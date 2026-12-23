# Technical Specification — ProofHire (Milestone 2)

**Proyek:** ProofHire — Seleksi Berbasis Karya  
**Program:** Path Project Software Engineering, Academya Arkavidia 11.0  
**Tenggat Pengumpulan:** Jumat, 25 Desember 2026, pukul 23.59 WIB *(mengacu pada SE Guideline Milestone 2)*  
**Lokasi Dokumen di Repo:** `docs/spec_m2.md` *(berdampingan dengan `docs/spec.md`; dokumen referensi resmi SE PRD & Guideline disimpan di `.docs/`)*  
**Fokus Utama Dokumen:** Kerangka fondasi & *migration* Milestone 2 (**PR #0**), skema database lanjutan (11 entitas), spesifikasi mendalam **Fitur 1 (PR #0 + Tantangan Multi-Stage & Kunci Rubrik)**, serta kontrak sinkronisasi untuk **Fitur 2–4**.

## 1. Ringkasan Sistem dan Batas Ruang Lingkup

Milestone 2 melanjutkan *repository*, ERD, *API contract*, dan *deck* Milestone 1 untuk mengubah ProofHire dari seleksi 1 tahap menjadi **proses seleksi bertahap (multi-stage)** dari awal hingga keputusan akhir (`BERJALAN`, `GUGUR`, `DITERIMA`), dilengkapi *progress tracker* kandidat, *audit log* + reaktivasi lamaran, ringkasan karya berbasis AI dengan *fallback*, *automated unit test*, *API collection*, dan *deployment* ke Vercel.

### Pembagian Tugas Tim (4 Vertical Slice)

| Fitur & PIC | Entitas DB | Cakupan API | Layar UI & Aturan Kunci | Dokumen & Uji |
| :--- | :--- | :--- | :--- | :--- |
| **1. PR #0, Multi-Stage & Rubrik** *(PIC: Kamu)* | `challenges`, `stages`, `criteria` + migration 11 entitas, `seed.ts`, `.env.example` | 1. Update Buat Tantangan (multi-stage) · 2. Daftar & Detail Tantangan (+ `isRubricLocked`) · 3. Helper otorisasi terpusat | Layar Figma **Buat Tantangan Multi-Stage** + validasi bobot = 100%, `passThreshold`, `minScore`, & kunci rubrik | ERD & Migration M2, Refactor Log otorisasi, Postman tantangan & uji rubrik terkunci |
| **2. Kiriman Multi-Tahap & Progress Tracker** | `applications`, `application_stages`, `submissions` | 4. Update Lamar Tantangan · 5. Update Kirim Karya per tahap aktif · 6. Progress Tracker & Umpan Balik Kandidat | Layar Figma **Progress Tracker Kandidat** (tahap terdahulu, aktif, terkunci) + umpan balik kualitatif (blokir skor/rubrik) | Kontrak API Kandidat, Postman kirim karya & uji tahap belum aktif / batas akses |
| **3. Evaluasi Kelulusan, Audit Log & Reaktivasi** | `assessments`, `assessment_scores`, `audit_logs` | 7. Update Nilai Karya (transaksi atomik) · 8. Daftar Audit Log · 9. Reaktivasi Lamaran Gugur | Layar Figma **Ringkasan Hasil Penilaian & Audit Log Recruiter** + modal reaktivasi `GUGUR` (alasan wajib) | **Unit test** skor & kelulusan (`pure function`), Refactor Log keputusan, uji ambang/minimum/lulus akhir |
| **4. Ringkasan AI & Fallback** | `ai_summaries` | 10. Ambil Ringkasan AI (cache DB) · 11. Buat / Buat Ulang Ringkasan AI | Layar Figma **Form Penilaian + Panel Ringkasan AI Recruiter** (timeout 8d, maks 1 retry, fallback ke teks asli) | Architecture Notes AI & fallback, uji AI berhasil vs gagal, kompilasi PDF Refactor+Uji & Deck M1+M2 |

### Di Luar Cakupan (Out-of-Scope)
- Batas waktu (*deadline*) kiriman per tahap.
- Unggah berkas (*file upload*) — kiriman tetap berupa tautan *repository* dan ringkasan teks.
- Reset password, verifikasi email, *pagination*, pencarian, penyaringan daftar, serta notifikasi.
- Supabase Auth, Row Level Security (RLS), dan PostgREST bawaan (akses DB tetap murni melalui backend Next.js + Prisma).

## 2. Arsitektur, Tech Stack, dan Konvensi Repository (PR #0)

### Tech Stack & Deployment Wajib
- **Framework:** Next.js (App Router) + Next.js API Routes (REST), TypeScript (*strict mode*, tanpa `any`), Tailwind CSS.
- **Database & ORM:** Supabase PostgreSQL + Prisma 6 (melanjutkan M1).
- **Deployment Vercel:** Gunakan **Supabase connection pooler port `6543` mode `transaction`** untuk `DATABASE_URL` dan koneksi langsung port `5432` untuk `DIRECT_URL` (Prisma migrations).
- **Testing:** Vitest (`npm test`) untuk *unit test* fungsi perhitungan skor dan keputusan kelulusan.
- **Layanan AI (Backend-only):** Pemanggilan API LLM dilakukan sepenuhnya di backend (`src/services/ai-summary.service.ts`) dengan batas waktu **8000 ms** dan **maksimum 1 percobaan ulang**.

### Pemisahan Lapisan & Target Refactor dari Milestone 1
Sesuai kebutuhan **Refactor Log** (Guideline Bab 5.2.1), PR #0 menata ulang lapisan agar aturan bisnis tidak menumpuk di *route handler*:
1. **Route Handler (`src/app/api/**/route.ts`):** Hanya parsing HTTP, validasi Zod, memanggil *auth/ownership guard*, memanggil service, dan memetakan `AppError` ke JSON standar.
2. **Domain / Pure Logic (`src/lib/scoring.ts`):** Fungsi murni tanpa dependensi DB/HTTP untuk perhitungan skor berbobot, pembulatan, dan evaluasi kelulusan tahap (mudah di-*unit test*).
3. **Service Layer (`src/services/*.service.ts`):** Orkestrasi transaksi atomik (`prisma.$transaction`), penguncian rubrik, transisi status/tahap, pencatatan *audit log*, dan pemanggilan AI dengan *timeout/retry/fallback*.
4. **Repository Layer (`src/repositories/*.repo.ts`):** Query Prisma terisolasi (termasuk dukungan menerima `tx: Prisma.TransactionClient`).

### Struktur Folder Tambahan Milestone 2
Melanjutkan struktur `docs/spec.md`, tambahkan/perbarui berkas berikut di PR #0:

```text
.docs/                                      # Referensi lokal PRD & Guideline (di-gitignore jika pribadi)
docs/
├── spec.md                                 # Spesifikasi Milestone 1 (di-commit)
├── spec_m2.md                              # Spesifikasi Milestone 2 (di-commit)
├── API_CONTRACT.md                         # Dokumentasi kontrak API M1 + M2
├── ARCHITECTURE_NOTES.md                   # Pemisahan lapisan, status, audit, & AI fallback
└── postman_collection.json                 # API Collection tanpa kredensial rahasia
src/
├── app/
│   ├── candidate/
│   │   ├── challenges/page.tsx             # M1 (diperbarui ke multi-stage)
│   │   └── applications/[id]/page.tsx      # Fitur 2 (Layar Figma: Progress Tracker Kandidat)
│   ├── recruiter/
│   │   ├── challenges/new/page.tsx         # Fitur 1 (Layar Figma: Buat Tantangan Multi-Stage)
│   │   ├── applications/[id]/page.tsx      # Fitur 3 (Layar Figma: Ringkasan Penilaian & Audit Log)
│   │   └── assessments/[submissionId]/page.tsx # Fitur 4 (Layar Figma: Form Penilaian + Panel AI)
│   └── api/
│       ├── challenges/
│       │   ├── route.ts                    # Update M2 (multi-stage + passThreshold + minScore)
│       │   └── [id]/
│       │       ├── route.ts                # Update M2 (sertakan isRubricLocked)
│       │       └── apply/route.ts          # Update M2 (BERJALAN + currentStageId + Stage 1 BELUM_KIRIM)
│       ├── applications/
│       │   └── [id]/
│       │       ├── submissions/route.ts    # Update M2 (cek kepemilikan, tahap aktif, BELUM_KIRIM)
│       │       ├── progress/route.ts       # Fitur 2 (Progress Tracker + umpan balik kualitatif)
│       │       ├── audit-logs/route.ts     # Fitur 3 (Riwayat perubahan status & tahap)
│       │       └── reactivate/route.ts     # Fitur 3 (Aktivasi kembali lamaran GUGUR)
│       └── submissions/
│           └── [id]/
│               ├── assessments/route.ts    # Update M2 (transaksi nilai + transisi + lock + audit)
│               └── ai-summary/route.ts     # Fitur 4 (GET cache & POST generate/regenerate + fallback)
├── lib/
│   ├── prisma.ts                           # Singleton PrismaClient (PR #0)
│   ├── auth.ts                             # Refactor guard: requireAuth, requireRole, assert*Owner (PR #0)
│   ├── errors.ts                           # AppError + kode error M2 (PR #0)
│   └── scoring.ts                          # Pure functions skor & keputusan kelulusan (PR #0 stub -> Fitur 3)
├── validators/
│   ├── challenge.schema.ts                 # Update M2 (multi-stage)
│   ├── submission.schema.ts                # Update M2
│   ├── assessment.schema.ts                # Update M2 (+ qualitativeFeedback, reactivateSchema)
│   └── ai-summary.schema.ts                # Fitur 4
├── services/
│   ├── challenge.service.ts                # Fitur 1
│   ├── progress.service.ts                 # Fitur 2
│   ├── assessment.service.ts               # Fitur 3
│   ├── audit.service.ts                    # Fitur 3
│   └── ai-summary.service.ts               # Fitur 4
├── repositories/
│   ├── challenge.repo.ts                   # Fitur 1
│   ├── application-stage.repo.ts           # Fitur 2
│   ├── audit-log.repo.ts                   # Fitur 3
│   └── ai-summary.repo.ts                  # Fitur 4
└── __tests__/
    └── scoring.test.ts                     # Vitest unit test (kerangka di PR #0, lengkap di Fitur 3)
prisma/
├── schema.prisma                           # 11 entitas terkunci M2 (PR #0)
├── migrations/                             # Migration M1 + Migration M2
└── seed.ts                                 # Seed demo fiktif lengkap untuk semua skenario uji M2
```

### Konfigurasi Environment (`.env.example` — PR #0)
```env
# Supabase PostgreSQL — Vercel Deployment (Transaction Pooler port 6543)
DATABASE_URL="postgresql://USER.PROJECT_REF:PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"

# Supabase PostgreSQL — Direct Connection (port 5432 untuk Prisma Migrate)
DIRECT_URL="postgresql://postgres:PASSWORD@db.PROJECT_REF.supabase.co:5432/postgres"

# Autentikasi JWT (dari Milestone 1)
JWT_SECRET="replace-with-strong-random-secret"
JWT_EXPIRES_IN="7d"

# Integrasi AI Ringkasan Karya (Backend-only)
AI_PROVIDER_API_KEY="replace-with-llm-api-key"
AI_MODEL="gemini-2.5-flash"
AI_TIMEOUT_MS="8000"
AI_MAX_RETRIES="1"

# Opsional: set "true" untuk mensimulasikan skenario fallback AI saat demo/pengujian
AI_FORCE_FAIL="false"

NODE_ENV="development"
```

### Kode Error Tambahan Milestone 2 (`src/lib/errors.ts`)
Mempertahankan amplop JSON seragam dari `docs/spec.md`, tambahkan kode error domain berikut:

| HTTP Status | Kode Error | Kapan Digunakan |
| :--- | :--- | :--- |
| `400` | `STAGE_NOT_ACTIVE` | Kandidat mencoba mengirim karya pada tahap yang belum terbuka atau sudah lewat |
| `400` | `INVALID_STATUS_TRANSITION` | Kirim karya saat lamaran `GUGUR`/`DITERIMA`, atau reaktivasi pada lamaran yang bukan `GUGUR` |
| `409` | `RUBRIC_LOCKED` | Upaya mengubah rubrik atau urutan tahap yang sudah terkunci karena penilaian pertama telah masuk |
| `409` | `ALREADY_ASSESSED` | Penilaian dikirim ulang pada kiriman/tahap yang sudah selesai dinilai |

## 3. Skema Database Lengkap Milestone 2 (11 Entitas — PR #0)

Skema berikut memperluas 8 entitas Milestone 1 dengan **3 entitas baru** (`application_stages`, `audit_logs`, `ai_summaries`) serta kolom multi-stage pada `stages`, `criteria`, `applications`, `assessments`, dan `assessment_scores`.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum UserRole {
  CANDIDATE
  RECRUITER
}

// Tingkat 1: Status Keseluruhan Lamaran (M2)
enum ApplicationStatus {
  BERJALAN
  GUGUR
  DITERIMA
}

// Tingkat 3: Progres Per Tahap (M2)
enum StageProgressStatus {
  BELUM_KIRIM
  MENUNGGU_PENILAIAN
  DINILAI
}

enum AuditActorType {
  RECRUITER
  SYSTEM
}

enum AuditActionType {
  ASSESSMENT
  STAGE_ADVANCE
  FINAL_DECISION
  REACTIVATION
}

model User {
  id           String   @id @default(uuid())
  name         String
  email        String   @unique
  passwordHash String   @map("password_hash")
  role         UserRole
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  challenges   Challenge[]   @relation("RecruiterChallenges")
  applications Application[] @relation("CandidateApplications")
  assessments  Assessment[]  @relation("RecruiterAssessments")
  auditLogs    AuditLog[]    @relation("AuditActor")

  @@map("users")
}

model Challenge {
  id          String   @id @default(uuid())
  recruiterId String   @map("recruiter_id")
  title       String
  position    String
  description String
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  recruiter    User          @relation("RecruiterChallenges", fields: [recruiterId], references: [id], onDelete: Cascade)
  stages       Stage[]
  applications Application[]

  @@index([recruiterId])
  @@map("challenges")
}

model Stage {
  id             String   @id @default(uuid())
  challengeId    String   @map("challenge_id")
  name           String   // Misal: "Penyaringan", "Teknis", "Final"
  instructions   String
  order          Int      // Urutan 1, 2, 3, ...
  passThreshold  Decimal  @default(70.00) @map("pass_threshold") @db.Decimal(5, 2)
  isRubricLocked Boolean  @default(false) @map("is_rubric_locked")
  createdAt      DateTime @default(now()) @map("created_at")

  challenge          Challenge          @relation(fields: [challengeId], references: [id], onDelete: Cascade)
  criteria           Criterion[]
  submissions        Submission[]
  applicationStages  ApplicationStage[]
  activeApplications Application[]      @relation("CurrentStage")
  auditFromStages    AuditLog[]         @relation("AuditFromStage")
  auditToStages      AuditLog[]         @relation("AuditToStage")

  @@unique([challengeId, order])
  @@map("stages")
}

model Criterion {
  id          String  @id @default(uuid())
  stageId     String  @map("stage_id")
  name        String
  description String?
  weight      Int     // Persentase 1-100; total per stageId wajib 100
  minScore    Int     @default(1) @map("min_score") // Nilai minimum dimensi 1-5
  maxScore    Int     @default(5) @map("max_score")

  stage            Stage             @relation(fields: [stageId], references: [id], onDelete: Cascade)
  assessmentScores AssessmentScore[]

  @@index([stageId])
  @@map("criteria")
}

model Application {
  id             String            @id @default(uuid())
  challengeId    String            @map("challenge_id")
  candidateId    String            @map("candidate_id")
  status         ApplicationStatus @default(BERJALAN)
  // Tingkat 2: Penunjuk Tahap Aktif
  currentStageId String            @map("current_stage_id")
  createdAt      DateTime          @default(now()) @map("created_at")
  updatedAt      DateTime          @updatedAt @map("updated_at")

  challenge         Challenge          @relation(fields: [challengeId], references: [id], onDelete: Cascade)
  candidate         User               @relation("CandidateApplications", fields: [candidateId], references: [id], onDelete: Cascade)
  currentStage      Stage              @relation("CurrentStage", fields: [currentStageId], references: [id], onDelete: Restrict)
  stageProgresses   ApplicationStage[]
  submissions       Submission[]
  auditLogs         AuditLog[]

  @@unique([challengeId, candidateId])
  @@index([candidateId])
  @@index([currentStageId])
  @@map("applications")
}

// BARU (M2): Pelacakan progres per tahap pada satu lamaran
model ApplicationStage {
  id            String              @id @default(uuid())
  applicationId String              @map("application_id")
  stageId       String              @map("stage_id")
  status        StageProgressStatus @default(BELUM_KIRIM)
  unlockedAt    DateTime            @default(now()) @map("unlocked_at")
  updatedAt     DateTime            @updatedAt @map("updated_at")

  application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  stage       Stage       @relation(fields: [stageId], references: [id], onDelete: Restrict)

  @@unique([applicationId, stageId])
  @@index([stageId])
  @@map("application_stages")
}

model Submission {
  id            String   @id @default(uuid())
  applicationId String   @map("application_id")
  stageId       String   @map("stage_id")
  repositoryUrl String   @map("repository_url")
  summary       String
  submittedAt   DateTime @default(now()) @map("submitted_at")

  application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  stage       Stage       @relation(fields: [stageId], references: [id], onDelete: Restrict)
  assessment  Assessment?
  aiSummary   AiSummary?

  @@unique([applicationId, stageId])
  @@index([stageId])
  @@map("submissions")
}

model Assessment {
  id                  String   @id @default(uuid())
  submissionId        String   @unique @map("submission_id")
  recruiterId         String   @map("recruiter_id")
  totalScore          Decimal  @map("total_score") @db.Decimal(5, 2)
  passed              Boolean
  decisionReason      String   @map("decision_reason")
  qualitativeFeedback String?  @map("qualitative_feedback") // Ringkasan umpan balik kualitatif untuk kandidat
  notes               String?  // Catatan internal recruiter (tidak ditampilkan ke kandidat)
  assessedAt          DateTime @default(now()) @map("assessed_at")

  submission Submission        @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  recruiter  User              @relation("RecruiterAssessments", fields: [recruiterId], references: [id], onDelete: Cascade)
  scores     AssessmentScore[]

  @@index([recruiterId])
  @@map("assessments")
}

model AssessmentScore {
  id                  String  @id @default(uuid())
  assessmentId        String  @map("assessment_id")
  criterionId         String  @map("criterion_id")
  score               Int     // Wajib 1..5
  qualitativeFeedback String? @map("qualitative_feedback") // Umpan balik kualitatif per dimensi (boleh dilihat kandidat)

  assessment Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  criterion  Criterion  @relation(fields: [criterionId], references: [id], onDelete: Restrict)

  @@unique([assessmentId, criterionId])
  @@map("assessment_scores")
}

// BARU (M2): Riwayat perubahan status & perpindahan tahap
model AuditLog {
  id            String            @id @default(uuid())
  applicationId String            @map("application_id")
  actorId       String?           @map("actor_id")
  actorType     AuditActorType    @map("actor_type")
  actionType    AuditActionType   @map("action_type")
  fromStatus    ApplicationStatus @map("from_status")
  toStatus      ApplicationStatus @map("to_status")
  fromStageId   String?           @map("from_stage_id")
  toStageId     String?           @map("to_stage_id")
  reason        String
  createdAt     DateTime          @default(now()) @map("created_at")

  application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  actor       User?       @relation("AuditActor", fields: [actorId], references: [id], onDelete: SetNull)
  fromStage   Stage?      @relation("AuditFromStage", fields: [fromStageId], references: [id], onDelete: SetNull)
  toStage     Stage?      @relation("AuditToStage", fields: [toStageId], references: [id], onDelete: SetNull)

  @@index([applicationId, createdAt])
  @@map("audit_logs")
}

// BARU (M2): Cache hasil ringkasan AI per kiriman
model AiSummary {
  id                      String   @id @default(uuid())
  submissionId            String   @unique @map("submission_id")
  mentionedStack          Json     @map("mentioned_stack")          // string[]
  claimedFeatures         Json     @map("claimed_features")         // string[]
  manualVerificationItems Json     @map("manual_verification_items") // string[]
  sourceReadmeFetched     Boolean  @default(false) @map("source_readme_fetched")
  modelUsed               String?  @map("model_used")
  generatedAt             DateTime @default(now()) @map("generated_at")
  updatedAt               DateTime @updatedAt @map("updated_at")

  submission Submission @relation(fields: [submissionId], references: [id], onDelete: Cascade)

  @@map("ai_summaries")
}
```

## 4. Spesifikasi Mendalam PR #0 & Fitur 1 (PIC Kamu)

### 4.1. Cakupan Wajib PR #0 (`feat/m2-foundation-migration`)
1. **Prisma Schema & Migration M2:** Terapkan skema 11 entitas di atas dengan *migration* yang bersih dan reproducible (`npx prisma migrate dev --name m2_multistage_audit_ai`). Pastikan data/alur M1 tetap kompatibel (tantangan 1 tahap tetap berjalan sebagai kasus khusus multi-stage dengan `stages.length === 1`).
2. **Refactor Helper Otorisasi (`src/lib/auth.ts`):**
   Tambahkan helper terpusat agar Fitur 1–4 tidak menduplikasi query kepemilikan di setiap *route handler*:
   ```typescript
   export async function assertChallengeOwner(challengeId: string, recruiterId: string): Promise<Challenge>;
   export async function assertApplicationCandidate(applicationId: string, candidateId: string): Promise<Application>;
   export async function assertApplicationRecruiter(applicationId: string, recruiterId: string): Promise<Application>;
   export async function assertSubmissionRecruiter(submissionId: string, recruiterId: string): Promise<Submission>;
   ```
3. **Kerangka Pure Function & Vitest (`src/lib/scoring.ts` + `vitest.config.ts`):**
   Pasang Vitest, tambah skrip `"test": "vitest run"` di `package.json`, dan sediakan tipe + implementasi awal fungsi murni:
   - `roundScore(value: number): number` → `Math.round(value * 100) / 100`
   - `calculateWeightedScore(criteria, scores): number`
   - `evaluateStageDecision(input): StageDecisionResult`
4. **Seed Script Demo Lengkap (`prisma/seed.ts`):**
   Idempoten (`upsert`) membuat data fiktif siap uji untuk peninjau (Guideline Bab 5.3):
   - Akun *recruiter*: `recruiter@proofhire.test` / `Recruiter123!` dan *recruiter* kedua `recruiter2@proofhire.test` / `Recruiter123!` (untuk uji batas wewenang lintas *recruiter*).
   - Akun kandidat: `candidate@proofhire.test` / `Candidate123!` dan `candidate2@proofhire.test` / `Candidate123!` (untuk uji batas akses antar kandidat).
   - 1 tantangan multi-stage: **"Full-Stack ProofHire Challenge"** dengan 3 tahap berurutan:
     1. **Penyaringan** (`order: 1`, `passThreshold: 70`, kriteria: Kualitas Kode 40% min 3, Dokumentasi 30% min 2, Fungsionalitas 30% min 3).
     2. **Teknis** (`order: 2`, `passThreshold: 75`, kriteria: Arsitektur API 50% min 3, Pengujian & Edge Case 50% min 3).
     3. **Final** (`order: 3`, `passThreshold: 80`, kriteria: Desain Sistem 60% min 4, Presentasi & Kejelasan 40% min 3).
   - Data lamaran awal yang siap langsung dipakai untuk menguji: (a) naik tahap, (b) gugur karena 1 dimensi di bawah minimum, (c) reaktivasi, (d) lulus tahap terakhir (`DITERIMA`), dan (e) ringkasan AI berhasil/gagal.
5. **Konfigurasi Environment & Docs:** Update `.env.example` (pooler port `6543` + variabel AI) dan kerangka `docs/ARCHITECTURE_NOTES.md` serta `docs/API_CONTRACT.md`.

### 4.2. Cakupan Fitur 1 — Tantangan Multi-Stage & Integritas Rubrik
- **`POST /api/challenges` (`RECRUITER`):**
  - Menerima `title`, `position`, `description`, dan `stages[]` (minimal 1 tahap, berurutan `1..N`).
  - Setiap tahap memiliki `name`, `instructions`, `passThreshold` (`0..100`), dan `criteria[]` (`name`, `description?`, `weight`, `minScore` `1..5`).
  - Validasi Zod + Service: total `weight` tiap tahap **wajib tepat 100%**, `minScore` berada di `1..5`, dan seluruh `challenge` + `stages` + `criteria` disimpan dalam 1 transaksi atomik.
- **`PATCH /api/challenges/[id]/stages/[stageId]/rubric` (atau blokir mutasi rubrik):**
  - Jika `stage.isRubricLocked === true`, tolak dengan `409 RUBRIC_LOCKED` dan pastikan tidak ada perubahan data di DB.
  - Urutan tahap (`order`) yang sudah dilalui kandidat tidak dapat dihapus atau diubah urutannya.
- **Layar UI (`/recruiter/challenges/new` — Layar Figma 4):**
  - Form dinamis tambah/hapus tahap berurutan, input ambang lulus tahap, dan daftar kriteria dengan bobot + nilai minimum dimensi.
  - Tampilkan indikator total bobot per tahap secara *real-time* serta state `loading`, `error`, dan `success`.

## 5. Kontrak Sinkronisasi untuk Fitur 2, 3, dan 4

### 5.1. Ringkasan Endpoint Milestone 2

| No | Fungsi API | Method & Path | Aktor | Aturan Kunci & Respons |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Buat tantangan multi-stage | `POST /api/challenges` | `RECRUITER` | Validasi `stages.length >= 1`, `SUM(weight) === 100` per tahap, `passThreshold` 0–100, `minScore` 1–5. |
| 2 | Daftar & detail tantangan | `GET /api/challenges`, `GET /api/challenges/[id]` | Terautentikasi | Recruiter melihat `stages`, `criteria`, `isRubricLocked`, dan kiriman; Kandidat **tidak** menerima `criteria`, `passThreshold`, `minScore`, atau skor. |
| 3 | Lamar tantangan | `POST /api/challenges/[id]/apply` | `CANDIDATE` | Buat `Application(BERJALAN, currentStageId = stage1)` + `ApplicationStage(stage1, BELUM_KIRIM)` dalam 1 transaksi. Duplikat → `409`. |
| 4 | Kirim karya tahap aktif | `POST /api/applications/[id]/submissions` | `CANDIDATE` | Cek kepemilikan (`403`), `application.status === BERJALAN` (`400`), `stageId === currentStageId` (`400 STAGE_NOT_ACTIVE`), dan `ApplicationStage.status === BELUM_KIRIM` (`409`). Simpan `Submission` + ubah `ApplicationStage` ke `MENUNGGU_PENILAIAN` dalam 1 transaksi. |
| 5 | Progress tracker kandidat | `GET /api/applications/[id]/progress` | `CANDIDATE` | Cek kepemilikan (`403`). Kembalikan status lamaran, daftar tahap dengan label (`SELESAI` / `AKTIF` / `TERKUNCI`), progres tahap, dan `qualitativeFeedback` per dimensi (hanya jika sudah `DINILAI`). **Wajib hapus** skor mentah, bobot, ambang, dan catatan internal. |
| 6 | Nilai karya & evaluasi tahap | `POST /api/submissions/[id]/assessments` | `RECRUITER` | Cek kepemilikan (`403`) dan belum dinilai (`409 ALREADY_ASSESSED`). Hitung skor & keputusan via `src/lib/scoring.ts`. Dalam 1 transaksi: simpan `Assessment` + `AssessmentScore[]`, set `Stage.isRubricLocked = true`, set `ApplicationStage = DINILAI`, update `Application` (`BERJALAN` + maju tahap + buat `ApplicationStage` baru `BELUM_KIRIM`, atau `DITERIMA`, atau `GUGUR`), dan tulis `AuditLog`. |
| 7 | Audit log lamaran | `GET /api/applications/[id]/audit-logs` | `RECRUITER` | Cek `assertApplicationRecruiter` (`403`). Kembalikan riwayat terurut kronologis (`createdAt DESC`) dengan pelaku, waktu, `actionType`, status/tahap sebelum–sesudah, dan alasan. |
| 8 | Reaktivasi lamaran gugur | `POST /api/applications/[id]/reactivate` | `RECRUITER` | Cek `assertApplicationRecruiter` (`403`), `status === GUGUR` (`400 INVALID_STATUS_TRANSITION`), dan `reason` wajib diisi (min. 5 karakter). Transaksi: ubah `Application.status = BERJALAN` + tulis `AuditLog(REACTIVATION)`. |
| 9 | Ambil ringkasan AI (cache) | `GET /api/submissions/[id]/ai-summary` | `RECRUITER` | Cek `assertSubmissionRecruiter` (`403`). Kembalikan cache `AiSummary` jika sudah ada, atau `data: null` tanpa memanggil LLM. |
| 10 | Buat / buat ulang ringkasan AI | `POST /api/submissions/[id]/ai-summary` | `RECRUITER` | Cek `assertSubmissionRecruiter` (`403`). Jika cache ada dan `regenerate !== true`, kembalikan cache. Ambil README dari `repositoryUrl` + `summary` kandidat, panggil LLM lewat backend (timeout 8d, maks 1 retry). Simpan ke `AiSummary` jika berhasil; jika gagal, kembalikan payload fallback (`available: false`, `candidateSummary`) agar penilaian tetap jalan. |

### 5.2. Rumus Skor Berbobot & Aturan Keputusan (`src/lib/scoring.ts`)
- **Skor berbobot (konsisten M1 & M2):**
  $$\text{total\_score} = \text{round}\left(\sum_{i=1}^{n} w_i \times \frac{s_i}{5},\ 2\right)$$
  dengan pembulatan `Math.round(val * 100) / 100` (2 desimal).
- **Syarat lulus tahap:** `totalScore >= passThreshold` **DAN** untuk setiap dimensi $i$, `score_i >= minScore_i`.
- **Alasan otomatis pada `Assessment.decisionReason` & `AuditLog.reason`:**
  - Lulus & ada tahap berikutnya: `"Lulus tahap [Nama Tahap] (skor X >= ambang Y, seluruh dimensi memenuhi minimum); lanjut ke [Nama Tahap Berikutnya]."`
  - Lulus tahap terakhir: `"Lulus tahap akhir [Nama Tahap] (skor X >= ambang Y); lamaran DITERIMA."`
  - Gugur: sebutkan penyebab spesifik (skor total di bawah ambang dan/atau daftar nama dimensi yang nilainya di bawah minimum).

## 6. Skenario Pengujian Wajib & Asumsi PRD

### 5 Skenario Wajib (PDF Refactor Log & Hasil Pengujian — Guideline Bab 5.2.2)

| No | Skenario Wajib | Bukti yang Harus Didokumentasikan |
| :--- | :--- | :--- |
| 1 | Skor tepat pada ambang dan seluruh dimensi memenuhi minimum | Output `vitest` + API response menunjukkan lulus, tahap aktif maju, tahap baru berstatus `BELUM_KIRIM`. |
| 2 | Skor total memenuhi ambang, tetapi satu dimensi di bawah minimum | Output `vitest` + API response + entri `audit_logs` menunjukkan lamaran `GUGUR` beserta alasan dimensi yang gagal. |
| 3 | Lulus pada tahap terakhir | API response + layar recruiter + `audit_logs` menunjukkan status `DITERIMA`. |
| 4 | Tahap belum aktif atau rubrik telah terkunci | API response (`400 STAGE_NOT_ACTIVE` / `409 RUBRIC_LOCKED`) + bukti DB tidak berubah. |
| 5 | Ringkasan AI berhasil dan saat layanan tidak tersedia (*fallback*) | Tangkapan layar & API response kondisi berhasil (tersimpan di DB) dan kondisi gagal (teks asli tampil, penanda tidak tersedia muncul, penilaian rubrik tetap sukses). |

### Asumsi Teknis Terdokumentasi (PRD Bab 6)
1. **Status tahap terkunci di Progress Tracker:** Tahap yang belum memiliki baris di `application_stages` direpresentasikan sebagai `TERKUNCI` di sisi API/UI kandidat sehingga baris baru hanya dibuat saat tahap resmi dibuka.
2. **Perilaku reaktivasi lamaran `GUGUR`:** Saat *recruiter* mengaktifkan kembali lamaran `GUGUR` dengan alasan eksplisit, status keseluruhan kembali ke `BERJALAN` pada `currentStageId` yang sama (dan jika `ApplicationStage` tahap tersebut sebelumnya `DINILAI`, penilaian tetap tercatat di riwayat sementara status lamaran dapat ditindaklanjuti atau dibuka ulang sesuai alur demo yang didokumentasikan).
3. **Pembacaan README repository:** Backend mencoba mengambil `README.md` dari URL GitHub publik (cabang `main`/`master`) dengan batas waktu singkat; jika tidak dapat diakses (mis. privat atau bukan GitHub), backend tetap membuat ringkasan berbasis `submission.summary` dan menandai `sourceReadmeFetched: false`.
4. **Simulasi *fallback* AI untuk demo peninjau:** Variabel lingkungan `AI_FORCE_FAIL` atau simulasi kegagalan di *service* disediakan untuk memverifikasi kondisi *fallback* secara deterministik tanpa merusak alur penilaian.

## 7. Alur Git & Checklist Pengumpulan Akhir

### Alur Branch & Pull Request
1. **PR #0 (`feat/m2-foundation-migration` — PIC Kamu):** Migration 11 entitas, refactor `src/lib/auth.ts` & `src/lib/errors.ts`, kerangka `src/lib/scoring.ts` + Vitest, `prisma/seed.ts` demo fiktif, `.env.example` (pooler `6543`), dan pembaruan `docs/`. Merge ke `main` terlebih dahulu.
2. **PR Fitur Paralel (4 Branch):**
   - `feat/m2-multistage-challenges` (Fitur 1)
   - `feat/m2-candidate-progress` (Fitur 2)
   - `feat/m2-assessment-audit` (Fitur 3)
   - `feat/m2-ai-summary-fallback` (Fitur 4)
3. **PR Final (`chore/m2-integration-docs`):** Kompilasi koleksi Postman final, verifikasi *deployment* Vercel + Supabase pooler `6543`, dan finalisasi `README.md`.

### Checklist Deliverables (Jumat, 25 Desember 2026, 23.59 WIB)
- **Repository GitHub:** Source code M1 + M2, `prisma/migrations`, `prisma/seed.ts`, unit test (`npm test`), `docs/postman_collection.json` (tanpa secret), `.env.example`, `README.md`, `docs/API_CONTRACT.md`, `docs/ARCHITECTURE_NOTES.md`, dan riwayat PR per anggota.
- **PDF Catatan Refactor & Hasil Pengujian:** Gabungan *Refactor Log* (sebelum–sesudah, alasan, uji konsistensi) dan bukti 5 skenario pengujian wajib dalam 1 PDF.
- **Aplikasi Ter-deploy (Vercel):** URL aktif + panduan akun demo fiktif kandidat & *recruiter* yang siap dipakai peninjau.
- **PDF Deck Dokumentasi Gabungan (`SE_M2_[NamaKelompok]_Deck.pdf`):** Lanjutan dari *deck* Milestone 1 (mempertahankan pembuka M1 + seluruh sub-bab 5.4 Guideline M2) diekspor menjadi 1 PDF dan diunggah ke website Arkavidia.
