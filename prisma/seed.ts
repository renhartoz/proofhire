import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  ApplicationStatus,
  AuditActionType,
  AuditActorType,
  StageProgressStatus,
  UserRole,
} from "../src/generated/prisma/enums";
import { evaluateStageDecision } from "../src/lib/scoring";

/**
 * Seed demo fiktif Milestone 2 (idempoten, aman dijalankan berulang).
 *
 * Akun:
 * - recruiter@proofhire.test / Recruiter123!
 * - recruiter2@proofhire.test / Recruiter123!
 * - candidate@proofhire.test / Candidate123!
 * - candidate2@proofhire.test / Candidate123!
 *
 * Skenario awal pada "Full-Stack ProofHire Challenge":
 * - Kandidat 1 (candidate@proofhire.test): BERJALAN di tahap Final.
 *   Sudah lulus Penyaringan -> Teknis -> Final (skenario naik tahap + bukti audit log).
 *   Kiriman Tahap 1 memiliki ringkasan AI berhasil (cache DB).
 *   Recruiter dapat menilai kiriman Final untuk menguji skenario DITERIMA.
 * - Kandidat 2 (candidate2@proofhire.test): GUGUR di tahap Penyaringan karena
 *   skor total 76 >= 70 tetapi dimensi Kualitas Kode 2 < minimum 3.
 *   Lamaran ini dapat diuji untuk skenario reaktivasi (GUGUR -> BERJALAN).
 * - Skenario fallback AI dapat diuji dengan mengosongkan AI_PROVIDER_API_KEY
 *   atau mengatur AI_FORCE_FAIL=true saat meminta ringkasan AI untuk kiriman
 *   yang belum memiliki cache (misal kiriman Tahap 2 kandidat 1).
 *
 * Jalankan: npm run db:seed
 */

const SEED_USERS = [
  {
    name: "Recruiter Fiktif",
    email: "recruiter@proofhire.test",
    password: "Recruiter123!",
    role: UserRole.RECRUITER,
  },
  {
    name: "Recruiter Fiktif 2",
    email: "recruiter2@proofhire.test",
    password: "Recruiter123!",
    role: UserRole.RECRUITER,
  },
  {
    name: "Kandidat Fiktif",
    email: "candidate@proofhire.test",
    password: "Candidate123!",
    role: UserRole.CANDIDATE,
  },
  {
    name: "Kandidat Fiktif 2",
    email: "candidate2@proofhire.test",
    password: "Candidate123!",
    role: UserRole.CANDIDATE,
  },
] as const;

const IDS = {
  challenge: "a0000000-0000-4000-8000-000000000001",
  stages: {
    penyaringan: "a0000000-0000-4000-8000-000000000101",
    teknis: "a0000000-0000-4000-8000-000000000102",
    final: "a0000000-0000-4000-8000-000000000103",
  },
  criteria: {
    kualitasKode: "a0000000-0000-4000-8000-000000000201",
    dokumentasi: "a0000000-0000-4000-8000-000000000202",
    fungsionalitas: "a0000000-0000-4000-8000-000000000203",
    arsitekturApi: "a0000000-0000-4000-8000-000000000204",
    pengujianEdgeCase: "a0000000-0000-4000-8000-000000000205",
    desainSistem: "a0000000-0000-4000-8000-000000000206",
    presentasiKejelasan: "a0000000-0000-4000-8000-000000000207",
  },
  applications: {
    lulusBerjalan: "a0000000-0000-4000-8000-000000000301",
    gugur: "a0000000-0000-4000-8000-000000000302",
  },
  submissions: {
    lulusStage1: "a0000000-0000-4000-8000-000000000401",
    lulusStage2: "a0000000-0000-4000-8000-000000000402",
    gugurStage1: "a0000000-0000-4000-8000-000000000403",
  },
  assessments: {
    lulusStage1: "a0000000-0000-4000-8000-000000000501",
    lulusStage2: "a0000000-0000-4000-8000-000000000502",
    gugurStage1: "a0000000-0000-4000-8000-000000000503",
  },
  aiSummaryStage1: "a0000000-0000-4000-8000-000000000701",
  auditLogs: {
    lulusAssessment1: "a0000000-0000-4000-8000-000000000801",
    lulusAdvance1: "a0000000-0000-4000-8000-000000000802",
    lulusAssessment2: "a0000000-0000-4000-8000-000000000803",
    lulusAdvance2: "a0000000-0000-4000-8000-000000000804",
    gugurAssessment: "a0000000-0000-4000-8000-000000000805",
    gugurFinalDecision: "a0000000-0000-4000-8000-000000000806",
  },
} as const;

const DATES = {
  day1: new Date("2026-12-19T01:00:00.000Z"),
  day1Later: new Date("2026-12-19T01:05:00.000Z"),
  day2: new Date("2026-12-19T02:00:00.000Z"),
  day2Later: new Date("2026-12-19T02:05:00.000Z"),
  day3: new Date("2026-12-19T03:00:00.000Z"),
  day3Later: new Date("2026-12-19T03:05:00.000Z"),
} as const;

const CHALLENGE_DATA = {
  title: "Full-Stack ProofHire Challenge",
  position: "Full-Stack Engineer",
  description:
    "Tantangan fiktif multi-stage untuk menguji alur seleksi bertahap ProofHire: kandidat mengirim karya pada tahap aktif, recruiter menilai dengan rubrik berbobot, dan sistem menetapkan kelulusan tahap.",
} as const;

const STAGE_DATA = [
  {
    key: "penyaringan" as const,
    id: IDS.stages.penyaringan,
    name: "Penyaringan",
    order: 1,
    passThreshold: 70,
    instructions:
      "Kirim tautan repositori dan ringkasan singkat solusi full-stack yang menunjukkan kualitas kode, dokumentasi, dan fungsionalitas utama.",
    criteria: [
      {
        id: IDS.criteria.kualitasKode,
        name: "Kualitas Kode",
        description: "Struktur, keterbacaan, dan konsistensi implementasi.",
        weight: 40,
        minScore: 3,
      },
      {
        id: IDS.criteria.dokumentasi,
        name: "Dokumentasi",
        description: "Kejelasan README dan instruksi menjalankan proyek.",
        weight: 30,
        minScore: 2,
      },
      {
        id: IDS.criteria.fungsionalitas,
        name: "Fungsionalitas",
        description: "Kesesuaian fitur utama dengan instruksi tantangan.",
        weight: 30,
        minScore: 3,
      },
    ],
  },
  {
    key: "teknis" as const,
    id: IDS.stages.teknis,
    name: "Teknis",
    order: 2,
    passThreshold: 75,
    instructions:
      "Kembangkan API untuk alur tantangan multi-stage, sertakan pengujian, dan jelaskan penanganan edge case pada ringkasan kiriman.",
    criteria: [
      {
        id: IDS.criteria.arsitekturApi,
        name: "Arsitektur API",
        description: "Pemisahan tanggung jawab, validasi, dan konsistensi kontrak API.",
        weight: 50,
        minScore: 3,
      },
      {
        id: IDS.criteria.pengujianEdgeCase,
        name: "Pengujian & Edge Case",
        description: "Cakupan pengujian dan ketahanan terhadap kasus batas.",
        weight: 50,
        minScore: 3,
      },
    ],
  },
  {
    key: "final" as const,
    id: IDS.stages.final,
    name: "Final",
    order: 3,
    passThreshold: 80,
    instructions:
      "Kirim rancangan sistem akhir dan ringkasan presentasi solusi yang menjelaskan trade-off arsitektur serta kejelasan komunikasi teknis.",
    criteria: [
      {
        id: IDS.criteria.desainSistem,
        name: "Desain Sistem",
        description: "Kedalaman rancangan, skalabilitas, dan trade-off.",
        weight: 60,
        minScore: 4,
      },
      {
        id: IDS.criteria.presentasiKejelasan,
        name: "Presentasi & Kejelasan",
        description: "Kejelasan penjelasan solusi dan keputusan teknis.",
        weight: 40,
        minScore: 3,
      },
    ],
  },
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum di-set. Salin .env.example menjadi .env.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    // 1) Akun demo fiktif (upsert berdasarkan email)
    const usersByEmail = new Map<string, { id: string }>();

    for (const user of SEED_USERS) {
      const passwordHash = await hash(user.password, 10);

      const saved = await prisma.user.upsert({
        where: { email: user.email },
        update: { name: user.name, role: user.role, passwordHash },
        create: {
          name: user.name,
          email: user.email,
          role: user.role,
          passwordHash,
        },
        select: { id: true, email: true },
      });

      usersByEmail.set(saved.email, { id: saved.id });
      console.log(`✓ ${user.role.padEnd(9)} ${user.email}`);
    }

    const recruiter1 = usersByEmail.get("recruiter@proofhire.test");
    const candidate1 = usersByEmail.get("candidate@proofhire.test");
    const candidate2 = usersByEmail.get("candidate2@proofhire.test");

    if (!recruiter1 || !candidate1 || !candidate2) {
      throw new Error("Gagal membuat akun demo dasar");
    }

    // 2) Tantangan multi-stage + tahap + kriteria
    const challenge = await prisma.challenge.upsert({
      where: { id: IDS.challenge },
      update: {
        recruiterId: recruiter1.id,
        title: CHALLENGE_DATA.title,
        position: CHALLENGE_DATA.position,
        description: CHALLENGE_DATA.description,
      },
      create: {
        id: IDS.challenge,
        recruiterId: recruiter1.id,
        title: CHALLENGE_DATA.title,
        position: CHALLENGE_DATA.position,
        description: CHALLENGE_DATA.description,
      },
    });

    for (const stageData of STAGE_DATA) {
      const stage = await prisma.stage.upsert({
        where: { id: stageData.id },
        update: {
          challengeId: challenge.id,
          name: stageData.name,
          instructions: stageData.instructions,
          order: stageData.order,
          passThreshold: stageData.passThreshold,
        },
        create: {
          id: stageData.id,
          challengeId: challenge.id,
          name: stageData.name,
          instructions: stageData.instructions,
          order: stageData.order,
          passThreshold: stageData.passThreshold,
        },
      });

      for (const criterion of stageData.criteria) {
        await prisma.criterion.upsert({
          where: { id: criterion.id },
          update: {
            stageId: stage.id,
            name: criterion.name,
            description: criterion.description,
            weight: criterion.weight,
            minScore: criterion.minScore,
            maxScore: 5,
          },
          create: {
            id: criterion.id,
            stageId: stage.id,
            name: criterion.name,
            description: criterion.description,
            weight: criterion.weight,
            minScore: criterion.minScore,
            maxScore: 5,
          },
        });
      }
    }

    console.log(`✓ CHALLENGE ${CHALLENGE_DATA.title} (3 tahap, 7 kriteria)`);

    // 3) Lamaran kandidat 1: BERJALAN di tahap Final (sudah lulus tahap 1 & 2)
    const appPassed = await prisma.application.upsert({
      where: {
        challengeId_candidateId: {
          challengeId: challenge.id,
          candidateId: candidate1.id,
        },
      },
      update: {
        status: ApplicationStatus.BERJALAN,
        currentStageId: IDS.stages.final,
      },
      create: {
        id: IDS.applications.lulusBerjalan,
        challengeId: challenge.id,
        candidateId: candidate1.id,
        status: ApplicationStatus.BERJALAN,
        currentStageId: IDS.stages.final,
      },
    });

    for (const stageProgress of [
      { stageId: IDS.stages.penyaringan, status: StageProgressStatus.DINILAI },
      { stageId: IDS.stages.teknis, status: StageProgressStatus.DINILAI },
      { stageId: IDS.stages.final, status: StageProgressStatus.BELUM_KIRIM },
    ]) {
      await prisma.applicationStage.upsert({
        where: {
          applicationId_stageId: {
            applicationId: appPassed.id,
            stageId: stageProgress.stageId,
          },
        },
        update: { status: stageProgress.status },
        create: {
          applicationId: appPassed.id,
          stageId: stageProgress.stageId,
          status: stageProgress.status,
        },
      });
    }

    const submission1 = await prisma.submission.upsert({
      where: {
        applicationId_stageId: {
          applicationId: appPassed.id,
          stageId: IDS.stages.penyaringan,
        },
      },
      update: {
        repositoryUrl: "https://github.com/proofhire-demo/fullstack-stage-1",
        summary:
          "Aplikasi full-stack dengan Next.js App Router, Prisma, dan PostgreSQL. Menyediakan autentikasi berbasis cookie, manajemen tantangan, serta rubrik penilaian berbobot. README memuat langkah instalasi dan cara menjalankan migration.",
        submittedAt: DATES.day1,
      },
      create: {
        id: IDS.submissions.lulusStage1,
        applicationId: appPassed.id,
        stageId: IDS.stages.penyaringan,
        repositoryUrl: "https://github.com/proofhire-demo/fullstack-stage-1",
        summary:
          "Aplikasi full-stack dengan Next.js App Router, Prisma, dan PostgreSQL. Menyediakan autentikasi berbasis cookie, manajemen tantangan, serta rubrik penilaian berbobot. README memuat langkah instalasi dan cara menjalankan migration.",
        submittedAt: DATES.day1,
      },
    });

    const submission2 = await prisma.submission.upsert({
      where: {
        applicationId_stageId: {
          applicationId: appPassed.id,
          stageId: IDS.stages.teknis,
        },
      },
      update: {
        repositoryUrl: "https://github.com/proofhire-demo/fullstack-stage-2",
        summary:
          "API multi-stage dengan validasi Zod, transaksi Prisma atomik, dan pengujian alur kelulusan tahap. Menangani edge case lamaran ganda, kiriman duplikat, serta transisi tahap yang tidak valid secara eksplisit.",
        submittedAt: DATES.day2,
      },
      create: {
        id: IDS.submissions.lulusStage2,
        applicationId: appPassed.id,
        stageId: IDS.stages.teknis,
        repositoryUrl: "https://github.com/proofhire-demo/fullstack-stage-2",
        summary:
          "API multi-stage dengan validasi Zod, transaksi Prisma atomik, dan pengujian alur kelulusan tahap. Menangani edge case lamaran ganda, kiriman duplikat, serta transisi tahap yang tidak valid secara eksplisit.",
        submittedAt: DATES.day2,
      },
    });

    // 4) Penilaian kandidat 1 (lulus tahap 1 & 2)
    const stage1Decision = evaluateStageDecision({
      stageName: "Penyaringan",
      criteria: STAGE_DATA[0].criteria.map((criterion) => ({
        id: criterion.id,
        name: criterion.name,
        weight: criterion.weight,
        minScore: criterion.minScore,
        maxScore: 5,
      })),
      scores: [
        { criterionId: IDS.criteria.kualitasKode, score: 4 },
        { criterionId: IDS.criteria.dokumentasi, score: 4 },
        { criterionId: IDS.criteria.fungsionalitas, score: 4 },
      ],
      passThreshold: STAGE_DATA[0].passThreshold,
      isFinalStage: false,
      nextStageName: "Teknis",
    });

    const stage2Decision = evaluateStageDecision({
      stageName: "Teknis",
      criteria: STAGE_DATA[1].criteria.map((criterion) => ({
        id: criterion.id,
        name: criterion.name,
        weight: criterion.weight,
        minScore: criterion.minScore,
        maxScore: 5,
      })),
      scores: [
        { criterionId: IDS.criteria.arsitekturApi, score: 4 },
        { criterionId: IDS.criteria.pengujianEdgeCase, score: 4 },
      ],
      passThreshold: STAGE_DATA[1].passThreshold,
      isFinalStage: false,
      nextStageName: "Final",
    });

    const assessment1 = await prisma.assessment.upsert({
      where: { submissionId: submission1.id },
      update: {
        recruiterId: recruiter1.id,
        totalScore: stage1Decision.totalScore,
        passed: stage1Decision.passed,
        decisionReason: stage1Decision.decisionReason,
        qualitativeFeedback:
          "Fondasi aplikasi rapi dan terdokumentasi. Fungsionalitas utama berjalan sesuai instruksi tahap penyaringan.",
        notes: "Catatan internal fiktif: lanjut ke tahap teknis.",
        assessedAt: DATES.day1Later,
      },
      create: {
        id: IDS.assessments.lulusStage1,
        submissionId: submission1.id,
        recruiterId: recruiter1.id,
        totalScore: stage1Decision.totalScore,
        passed: stage1Decision.passed,
        decisionReason: stage1Decision.decisionReason,
        qualitativeFeedback:
          "Fondasi aplikasi rapi dan terdokumentasi. Fungsionalitas utama berjalan sesuai instruksi tahap penyaringan.",
        notes: "Catatan internal fiktif: lanjut ke tahap teknis.",
        assessedAt: DATES.day1Later,
      },
    });

    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment1.id,
          criterionId: IDS.criteria.kualitasKode,
        },
      },
      update: { score: 4, qualitativeFeedback: "Struktur kode jelas dan konsisten." },
      create: {
        assessmentId: assessment1.id,
        criterionId: IDS.criteria.kualitasKode,
        score: 4,
        qualitativeFeedback: "Struktur kode jelas dan konsisten.",
      },
    });
    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment1.id,
          criterionId: IDS.criteria.dokumentasi,
        },
      },
      update: { score: 4, qualitativeFeedback: "README informatif dan mudah diikuti." },
      create: {
        assessmentId: assessment1.id,
        criterionId: IDS.criteria.dokumentasi,
        score: 4,
        qualitativeFeedback: "README informatif dan mudah diikuti.",
      },
    });
    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment1.id,
          criterionId: IDS.criteria.fungsionalitas,
        },
      },
      update: { score: 4, qualitativeFeedback: "Fitur utama berjalan dengan baik." },
      create: {
        assessmentId: assessment1.id,
        criterionId: IDS.criteria.fungsionalitas,
        score: 4,
        qualitativeFeedback: "Fitur utama berjalan dengan baik.",
      },
    });

    const assessment2 = await prisma.assessment.upsert({
      where: { submissionId: submission2.id },
      update: {
        recruiterId: recruiter1.id,
        totalScore: stage2Decision.totalScore,
        passed: stage2Decision.passed,
        decisionReason: stage2Decision.decisionReason,
        qualitativeFeedback:
          "Arsitektur API dan pengujian edge case sudah baik. Lanjut ke tahap final.",
        notes: "Catatan internal fiktif: performa Solid.",
        assessedAt: DATES.day2Later,
      },
      create: {
        id: IDS.assessments.lulusStage2,
        submissionId: submission2.id,
        recruiterId: recruiter1.id,
        totalScore: stage2Decision.totalScore,
        passed: stage2Decision.passed,
        decisionReason: stage2Decision.decisionReason,
        qualitativeFeedback:
          "Arsitektur API dan pengujian edge case sudah baik. Lanjut ke tahap final.",
        notes: "Catatan internal fiktif: performa Solid.",
        assessedAt: DATES.day2Later,
      },
    });

    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment2.id,
          criterionId: IDS.criteria.arsitekturApi,
        },
      },
      update: { score: 4, qualitativeFeedback: "Pemisahan lapisan jelas dan konsisten." },
      create: {
        assessmentId: assessment2.id,
        criterionId: IDS.criteria.arsitekturApi,
        score: 4,
        qualitativeFeedback: "Pemisahan lapisan jelas dan konsisten.",
      },
    });
    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment2.id,
          criterionId: IDS.criteria.pengujianEdgeCase,
        },
      },
      update: { score: 4, qualitativeFeedback: "Edge case utama tertangani dan diuji." },
      create: {
        assessmentId: assessment2.id,
        criterionId: IDS.criteria.pengujianEdgeCase,
        score: 4,
        qualitativeFeedback: "Edge case utama tertangani dan diuji.",
      },
    });

    // 5) Cache ringkasan AI berhasil untuk kiriman tahap 1 kandidat 1
    await prisma.aiSummary.upsert({
      where: { submissionId: submission1.id },
      update: {
        mentionedStack: ["Next.js", "TypeScript", "Prisma", "PostgreSQL"],
        claimedFeatures: [
          "Autentikasi berbasis cookie HttpOnly",
          "Manajemen tantangan dan rubrik berbobot",
          "Migration dan seed database",
        ],
        manualVerificationItems: [
          "Verifikasi konfigurasi cookie dan sesi JWT",
          "Jalankan migration pada database kosong",
        ],
        sourceReadmeFetched: true,
        modelUsed: "gemini-flash-lite-latest",
        generatedAt: DATES.day1Later,
      },
      create: {
        id: IDS.aiSummaryStage1,
        submissionId: submission1.id,
        mentionedStack: ["Next.js", "TypeScript", "Prisma", "PostgreSQL"],
        claimedFeatures: [
          "Autentikasi berbasis cookie HttpOnly",
          "Manajemen tantangan dan rubrik berbobot",
          "Migration dan seed database",
        ],
        manualVerificationItems: [
          "Verifikasi konfigurasi cookie dan sesi JWT",
          "Jalankan migration pada database kosong",
        ],
        sourceReadmeFetched: true,
        modelUsed: "gemini-flash-lite-latest",
        generatedAt: DATES.day1Later,
      },
    });

    // 6) Lamaran kandidat 2: GUGUR karena 1 dimensi di bawah minimum
    const appFailed = await prisma.application.upsert({
      where: {
        challengeId_candidateId: {
          challengeId: challenge.id,
          candidateId: candidate2.id,
        },
      },
      update: {
        status: ApplicationStatus.GUGUR,
        currentStageId: IDS.stages.penyaringan,
      },
      create: {
        id: IDS.applications.gugur,
        challengeId: challenge.id,
        candidateId: candidate2.id,
        status: ApplicationStatus.GUGUR,
        currentStageId: IDS.stages.penyaringan,
      },
    });

    await prisma.applicationStage.upsert({
      where: {
        applicationId_stageId: {
          applicationId: appFailed.id,
          stageId: IDS.stages.penyaringan,
        },
      },
      update: { status: StageProgressStatus.DINILAI },
      create: {
        applicationId: appFailed.id,
        stageId: IDS.stages.penyaringan,
        status: StageProgressStatus.DINILAI,
      },
    });

    const submission3 = await prisma.submission.upsert({
      where: {
        applicationId_stageId: {
          applicationId: appFailed.id,
          stageId: IDS.stages.penyaringan,
        },
      },
      update: {
        repositoryUrl: "https://github.com/proofhire-demo/fullstack-failed-stage-1",
        summary:
          "Implementasi full-stack dasar dengan antarmuka dan API yang berjalan, namun struktur kode masih monolitik dan README belum menjelaskan langkah deployment secara lengkap.",
        submittedAt: DATES.day3,
      },
      create: {
        id: IDS.submissions.gugurStage1,
        applicationId: appFailed.id,
        stageId: IDS.stages.penyaringan,
        repositoryUrl: "https://github.com/proofhire-demo/fullstack-failed-stage-1",
        summary:
          "Implementasi full-stack dasar dengan antarmuka dan API yang berjalan, namun struktur kode masih monolitik dan README belum menjelaskan langkah deployment secara lengkap.",
        submittedAt: DATES.day3,
      },
    });

    const failedDecision = evaluateStageDecision({
      stageName: "Penyaringan",
      criteria: STAGE_DATA[0].criteria.map((criterion) => ({
        id: criterion.id,
        name: criterion.name,
        weight: criterion.weight,
        minScore: criterion.minScore,
        maxScore: 5,
      })),
      scores: [
        { criterionId: IDS.criteria.kualitasKode, score: 2 },
        { criterionId: IDS.criteria.dokumentasi, score: 5 },
        { criterionId: IDS.criteria.fungsionalitas, score: 5 },
      ],
      passThreshold: STAGE_DATA[0].passThreshold,
      isFinalStage: false,
      nextStageName: "Teknis",
    });

    const assessment3 = await prisma.assessment.upsert({
      where: { submissionId: submission3.id },
      update: {
        recruiterId: recruiter1.id,
        totalScore: failedDecision.totalScore,
        passed: failedDecision.passed,
        decisionReason: failedDecision.decisionReason,
        qualitativeFeedback:
          "Skor total memenuhi ambang, tetapi kualitas kode belum mencapai nilai minimum tahap penyaringan.",
        notes: "Catatan internal fiktif: kandidat dapat dipertimbangkan ulang setelah reaktivasi.",
        assessedAt: DATES.day3Later,
      },
      create: {
        id: IDS.assessments.gugurStage1,
        submissionId: submission3.id,
        recruiterId: recruiter1.id,
        totalScore: failedDecision.totalScore,
        passed: failedDecision.passed,
        decisionReason: failedDecision.decisionReason,
        qualitativeFeedback:
          "Skor total memenuhi ambang, tetapi kualitas kode belum mencapai nilai minimum tahap penyaringan.",
        notes: "Catatan internal fiktif: kandidat dapat dipertimbangkan ulang setelah reaktivasi.",
        assessedAt: DATES.day3Later,
      },
    });

    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment3.id,
          criterionId: IDS.criteria.kualitasKode,
        },
      },
      update: { score: 2, qualitativeFeedback: "Perlu perbaikan struktur dan pemisahan modul." },
      create: {
        assessmentId: assessment3.id,
        criterionId: IDS.criteria.kualitasKode,
        score: 2,
        qualitativeFeedback: "Perlu perbaikan struktur dan pemisahan modul.",
      },
    });
    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment3.id,
          criterionId: IDS.criteria.dokumentasi,
        },
      },
      update: { score: 5, qualitativeFeedback: "Dokumentasi sangat lengkap." },
      create: {
        assessmentId: assessment3.id,
        criterionId: IDS.criteria.dokumentasi,
        score: 5,
        qualitativeFeedback: "Dokumentasi sangat lengkap.",
      },
    });
    await prisma.assessmentScore.upsert({
      where: {
        assessmentId_criterionId: {
          assessmentId: assessment3.id,
          criterionId: IDS.criteria.fungsionalitas,
        },
      },
      update: { score: 5, qualitativeFeedback: "Semua fitur utama berfungsi." },
      create: {
        assessmentId: assessment3.id,
        criterionId: IDS.criteria.fungsionalitas,
        score: 5,
        qualitativeFeedback: "Semua fitur utama berfungsi.",
      },
    });

    // 7) Audit log awal untuk kedua lamaran
    const auditLogs = [
      {
        id: IDS.auditLogs.lulusAssessment1,
        applicationId: appPassed.id,
        actorId: recruiter1.id,
        actorType: AuditActorType.RECRUITER,
        actionType: AuditActionType.ASSESSMENT,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.BERJALAN,
        fromStageId: IDS.stages.penyaringan,
        toStageId: IDS.stages.penyaringan,
        reason: stage1Decision.decisionReason,
        createdAt: DATES.day1Later,
      },
      {
        id: IDS.auditLogs.lulusAdvance1,
        applicationId: appPassed.id,
        actorId: null,
        actorType: AuditActorType.SYSTEM,
        actionType: AuditActionType.STAGE_ADVANCE,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.BERJALAN,
        fromStageId: IDS.stages.penyaringan,
        toStageId: IDS.stages.teknis,
        reason: "Tahap aktif maju dari Penyaringan ke Teknis.",
        createdAt: new Date(DATES.day1Later.getTime() + 1000),
      },
      {
        id: IDS.auditLogs.lulusAssessment2,
        applicationId: appPassed.id,
        actorId: recruiter1.id,
        actorType: AuditActorType.RECRUITER,
        actionType: AuditActionType.ASSESSMENT,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.BERJALAN,
        fromStageId: IDS.stages.teknis,
        toStageId: IDS.stages.teknis,
        reason: stage2Decision.decisionReason,
        createdAt: DATES.day2Later,
      },
      {
        id: IDS.auditLogs.lulusAdvance2,
        applicationId: appPassed.id,
        actorId: null,
        actorType: AuditActorType.SYSTEM,
        actionType: AuditActionType.STAGE_ADVANCE,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.BERJALAN,
        fromStageId: IDS.stages.teknis,
        toStageId: IDS.stages.final,
        reason: "Tahap aktif maju dari Teknis ke Final.",
        createdAt: new Date(DATES.day2Later.getTime() + 1000),
      },
      {
        id: IDS.auditLogs.gugurAssessment,
        applicationId: appFailed.id,
        actorId: recruiter1.id,
        actorType: AuditActorType.RECRUITER,
        actionType: AuditActionType.ASSESSMENT,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.GUGUR,
        fromStageId: IDS.stages.penyaringan,
        toStageId: IDS.stages.penyaringan,
        reason: failedDecision.decisionReason,
        createdAt: DATES.day3Later,
      },
      {
        id: IDS.auditLogs.gugurFinalDecision,
        applicationId: appFailed.id,
        actorId: null,
        actorType: AuditActorType.SYSTEM,
        actionType: AuditActionType.FINAL_DECISION,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.GUGUR,
        fromStageId: IDS.stages.penyaringan,
        toStageId: null,
        reason: failedDecision.decisionReason,
        createdAt: new Date(DATES.day3Later.getTime() + 1000),
      },
    ];

    for (const log of auditLogs) {
      await prisma.auditLog.upsert({
        where: { id: log.id },
        update: {
          applicationId: log.applicationId,
          actorId: log.actorId,
          actorType: log.actorType,
          actionType: log.actionType,
          fromStatus: log.fromStatus,
          toStatus: log.toStatus,
          fromStageId: log.fromStageId,
          toStageId: log.toStageId,
          reason: log.reason,
          createdAt: log.createdAt,
        },
        create: log,
      });
    }

    console.log("✓ APPLICATION kandidat@proofhire.test  -> BERJALAN di tahap Final");
    console.log(
      "✓ APPLICATION candidate2@proofhire.test -> GUGUR di tahap Penyaringan (skor 76, Kualitas Kode 2 < min 3)",
    );
    console.log("✓ AI SUMMARY  kiriman tahap 1 kandidat 1 tersimpan (berhasil)");
    console.log("✓ AUDIT LOG   6 entri awal siap ditampilkan");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});
