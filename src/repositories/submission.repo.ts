import { ApplicationStatus, StageProgressStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

/**
 * Bagian 3 — Submission Repository
 * Spec: Milestone 1 Technical Document §5 — API #7 (apply) & API #8 (submissions)
 *
 * Hanya operasi query Prisma untuk applications/submissions/stages terkait.
 * Tidak boleh ada logika HTTP atau aturan bisnis di layer ini.
 */

const applicationPublicSelect = {
  id: true,
  challengeId: true,
  status: true,
  currentStageId: true,
  createdAt: true,
} as const;

const submissionPublicSelect = {
  id: true,
  applicationId: true,
  repositoryUrl: true,
  summary: true,
  submittedAt: true,
} as const;

export async function findChallengeExists(challengeId: string) {
  return prisma.challenge.findUnique({
    where: { id: challengeId },
    select: { id: true },
  });
}

export async function findApplicationByChallengeAndCandidate(
  challengeId: string,
  candidateId: string,
) {
  return prisma.application.findUnique({
    where: {
      challengeId_candidateId: {
        challengeId,
        candidateId,
      },
    },
    select: applicationPublicSelect,
  });
}

export async function createApplication(params: {
  challengeId: string;
  candidateId: string;
  stageId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const application = await tx.application.create({
      data: {
        challengeId: params.challengeId,
        candidateId: params.candidateId,
        status: ApplicationStatus.BERJALAN,
        currentStageId: params.stageId,
      },
      select: applicationPublicSelect,
    });

    await tx.applicationStage.create({
      data: {
        applicationId: application.id,
        stageId: params.stageId,
        status: StageProgressStatus.BELUM_KIRIM,
      },
    });

    return application;
  });
}

export async function findApplicationById(applicationId: string) {
  return prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      challengeId: true,
      candidateId: true,
      status: true,
      currentStageId: true,
    },
  });
}

export async function findStageById(stageId: string) {
  return prisma.stage.findUnique({
    where: { id: stageId },
    select: {
      id: true,
      challengeId: true,
      order: true,
    },
  });
}

export async function findStageByChallengeAndOrder(challengeId: string, order: number) {
  return prisma.stage.findUnique({
    where: {
      challengeId_order: {
        challengeId,
        order,
      },
    },
    select: {
      id: true,
      challengeId: true,
      order: true,
    },
  });
}

export async function findApplicationStage(applicationId: string, stageId: string) {
  return prisma.applicationStage.findUnique({
    where: {
      applicationId_stageId: {
        applicationId,
        stageId,
      },
    },
    select: {
      id: true,
      applicationId: true,
      stageId: true,
      status: true,
    },
  });
}

export async function findSubmissionByApplicationAndStage(
  applicationId: string,
  stageId: string,
) {
  return prisma.submission.findUnique({
    where: {
      applicationId_stageId: {
        applicationId,
        stageId,
      },
    },
    select: submissionPublicSelect,
  });
}

export async function createSubmissionAndMarkSubmitted(params: {
  applicationId: string;
  stageId: string;
  repositoryUrl: string;
  summary: string;
}) {
  return prisma.$transaction(async (tx) => {
    const submission = await tx.submission.create({
      data: {
        applicationId: params.applicationId,
        stageId: params.stageId,
        repositoryUrl: params.repositoryUrl,
        summary: params.summary,
      },
      select: submissionPublicSelect,
    });

    await tx.applicationStage.update({
      where: {
        applicationId_stageId: {
          applicationId: params.applicationId,
          stageId: params.stageId,
        },
      },
      data: { status: StageProgressStatus.MENUNGGU_PENILAIAN },
    });

    return submission;
  });
}

/**
 * Daftar seluruh kiriman karya pada suatu tantangan beserta identitas kandidat
 * dan penilaian (jika sudah dinilai). Disediakan untuk modul Recruiter (Bagian 2/4).
 *
 * Catatan keamanan: pemanggil wajib memverifikasi kepemilikan tantangan lebih dulu
 * (misalnya dengan `assertChallengeOwner`) sebelum memanggil fungsi ini.
 */
export async function listByChallenge(challengeId: string) {
  return prisma.submission.findMany({
    where: {
      application: {
        challengeId,
      },
    },
    orderBy: {
      submittedAt: "desc",
    },
    select: {
      id: true,
      applicationId: true,
      stageId: true,
      repositoryUrl: true,
      summary: true,
      submittedAt: true,
      application: {
        select: {
          id: true,
          status: true,
          candidate: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      assessment: {
        select: {
          id: true,
          recruiterId: true,
          totalScore: true,
          notes: true,
          assessedAt: true,
          scores: {
            select: {
              id: true,
              criterionId: true,
              score: true,
            },
          },
        },
      },
    },
  });
}
