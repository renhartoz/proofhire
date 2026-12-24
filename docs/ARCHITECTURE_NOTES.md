# Architecture Notes — ProofHire Milestone 2

Dokumen ini adalah kerangka catatan arsitektur Milestone 2 (PR #0). Detail implementasi tiap fitur dilengkapi oleh PIC masing-masing.

## 1. Pemisahan Lapisan

- **Route Handler (`src/app/api/**/route.ts`)** — parsing HTTP, validasi Zod, memanggil guard otorisasi, memanggil service, dan memetakan `AppError` lewat `errorResponse`. Tidak menyimpan aturan bisnis.
- **Pure Logic (`src/lib/scoring.ts`)** — `roundScore`, `calculateWeightedScore`, `evaluateStageDecision`. Tanpa dependensi Prisma/HTTP sehingga mudah diuji dengan Vitest.
- **Service (`src/services/*.service.ts`)** — orkestrasi aturan bisnis dan transaksi atomik.
- **Repository (`src/repositories/*.repo.ts`)** — query Prisma terisolasi, termasuk operasi transaksi.
- **Auth Guard (`src/lib/auth.ts`)** — `requireAuth`, `requireRole`, `assertChallengeOwner`, `assertApplicationCandidate`, `assertApplicationRecruiter`, `assertSubmissionRecruiter`. Semua mengembalikan record yang sudah diverifikasi kepemilikannya (404 bila tidak ada, 403 bila bukan milik aktor).

## 2. Model Status Tiga Tingkat

| Tingkat | Enum / Field | Nilai |
| :--- | :--- | :--- |
| Keseluruhan lamaran | `Application.status` (`ApplicationStatus`) | `BERJALAN`, `GUGUR`, `DITERIMA` |
| Penunjuk tahap aktif | `Application.currentStageId` | FK ke `stages.id` |
| Progres per tahap | `ApplicationStage.status` (`StageProgressStatus`) | `BELUM_KIRIM`, `MENUNGGU_PENILAIAN`, `DINILAI` |

Asumsi: tahap yang belum terbuka tidak memiliki baris `application_stages` dan direpresentasikan sebagai `TERKUNCI` oleh API/UI kandidat.

## 3. Skor dan Keputusan Tahap

- Skor berbobot: `roundScore(SUM(weight_i * score_i / maxScore_i))`, `maxScore` default 5, pembulatan 2 desimal.
- Lulus tahap jika `totalScore >= passThreshold` **dan** setiap `score_i >= minScore_i`.
- `evaluateStageDecision` mengembalikan `outcome`: `ADVANCE` (masih ada tahap berikutnya), `ACCEPTED` (tahap final), atau `REJECTED` (GUGUR), beserta `decisionReason` spesifik.

## 4. Audit Log dan Integritas Rubrik

- Setiap perubahan status/tahap dicatat ke `audit_logs` (pelaku `RECRUITER`/`SYSTEM`, status asal-tujuan, tahap asal-tujuan, alasan).
- `Stage.isRubricLocked` di-set `true` saat penilaian pertama pada tahap tersebut tersimpan; mutasi rubrik setelahnya ditolak `409 RUBRIC_LOCKED`.
- Reaktivasi lamaran `GUGUR` wajib alasan dan dicatat sebagai `REACTIVATION`.

## 5. Ringkasan AI dan Fallback

- Cache tersimpan di `ai_summaries` per `submissionId`; panel memakai cache bila ada dan hanya memanggil ulang LLM jika diminta regenerate.
- Pemanggilan LLM hanya di backend (`src/services/ai-summary.service.ts`), timeout `8000 ms`, maksimum `1` retry, dan menghormati `AI_FORCE_FAIL=true` untuk simulasi kegagalan.
- Jika gagal, API mengembalikan penanda ringkasan tidak tersedia beserta teks asli `submission.summary`; penilaian rubrik tetap berjalan normal.

## 6. Refactor Log (PR #0)

### 6.1 Guard Otorisasi (`src/lib/auth.ts`)

**Sebelum:** hanya `requireAuth`, `requireRole`, dan `assertChallengeOwner` (mengembalikan `void` dengan `select: { recruiterId }`). Pemeriksaan kepemilikan lamaran/kiriman diduplikasi di service (mis. `submission.service.ts` dan `assessment.service.ts`).

**Sesudah:** `assertChallengeOwner` mengembalikan `Challenge`; ditambah `assertApplicationCandidate`, `assertApplicationRecruiter`, dan `assertSubmissionRecruiter` yang mengembalikan record terverifikasi. Service M1 yang relevan memakai helper ini sehingga aturan 404/403 konsisten.

### 6.2 Perhitungan Skor (`assessment.service.ts` → `src/lib/scoring.ts`)

**Sebelum:** `roundTwoDecimals` lokal dan reduce skor berbobot ditulis langsung di `assessment.service.ts`; tidak ada unit test.

**Sesudah:** logika murni dipindahkan ke `src/lib/scoring.ts` (`roundScore`, `calculateWeightedScore`, `evaluateStageDecision`) dan diuji di `src/__tests__/scoring.test.ts` dengan Vitest. Service memanggil pure function tersebut.

### 6.3 Model Lamaran

**Sebelum:** `ApplicationStatus` hanya `APPLIED`/`SUBMITTED`/`ASSESSED`; belum ada `ApplicationStage`, `AuditLog`, `AiSummary`, `passThreshold`, `minScore`, maupun kunci rubrik.

**Sesudah:** enum M2, `currentStageId`, dan 3 entitas baru terpasang lewat migration `20261220093000_m2_multistage_audit_ai` dengan backfill data M1.

## 7. Fitur 1 — Tantangan Multi-Stage & Integritas Rubrik

- **Pembuatan atomik:** `POST /api/challenges` memvalidasi bentuk dan total bobot (`SUM(weight) === 100` per tahap) di `createChallengeSchema.superRefine`, lalu `challenge.service.ts` mengulang guard aturan bisnis sebagai lapisan pertahanan. `challenge.repo.createChallengeWithStageAndCriteria` menyimpan challenge + stages + criteria dalam satu `prisma.$transaction`; `order` diberikan server `1..N` dari indeks array (`index + 1`) dan `maxScore` dikunci `5`.
- **Serialisasi Decimal:** `serializeRecruiterStages` mengubah `Stage.passThreshold` dari `Decimal` Prisma menjadi `number` pada semua respons recruiter (create, list, detail, PATCH rubrik) agar kontrak JSON konsisten (`70`, bukan `"70"`).
- **Visibilitas kandidat di repository:** query kandidat (`findChallengesForCandidate`, `findChallengeDetailForCandidate`) memakai `select` eksplisit yang tidak pernah mengambil `criteria`, `passThreshold`, `minScore`, `isRubricLocked`, `assessment`, maupun `scores`. Service hanya memetakan `myApplication` milik kandidat; data kandidat lain tidak pernah ikut terserialisasi.
- **Kunci rubrik:** `PATCH /api/challenges/[id]/stages/[stageId]/rubric` memeriksa kepemilikan (`assertChallengeOwner`, 404/403), keberadaan stage dalam challenge (`findStageForRubric`, 404), lalu menolak `409 RUBRIC_LOCKED` bila `isRubricLocked === true`. Pemeriksaan kunci diulang di dalam transaksi `replaceStageCriteria` sebelum `deleteMany` + `create` criteria. Transaksi tersebut hanya menyentuh relasi `criteria`; `order`, `name`, `instructions`, dan `passThreshold` tahap tidak pernah diubah. Penguncian `isRubricLocked = true` sendiri dilakukan oleh alur penilaian pertama (Fitur 3), bukan oleh endpoint Fitur 1.
- **Urutan tahap:** create menetapkan `order = 1..N`; list/detail selalu `orderBy: { order: "asc" }`; tidak ada endpoint Fitur 1 yang mengubah `order` tahap setelah dibuat.
- **UI form (`/recruiter/challenges/new`):** komponen `StageEditor` dan `RubricEditor` mengelola array tahap/kriteria secara dinamis, menghitung total bobot per tahap real-time, dan menonaktifkan simpan bila ada tahap dengan total bobot ≠ 100% sebelum memanggil `POST /api/challenges`.
