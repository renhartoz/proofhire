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

- **Isolasi Lapisan (Backend-only):**
  - `src/validators/ai-summary.schema.ts` — validasi parameter UUID, body opsional (`regenerate`, `simulateFailure`), serta sanitasi ketat output JSON LLM (`mentionedStack`, `claimedFeatures`, `manualVerificationItems`).
  - `src/lib/ai-summary-utils.ts` — fungsi murni (*pure helpers*) untuk membangun kandidat URL raw `README.md` GitHub (`main`/`master`), membersihkan pembungkus markdown code fence & parsing JSON, konversi DTO strict tanpa `any`, serta `executeWithTimeoutAndRetry`.
  - `src/repositories/ai-summary.repo.ts` — isolasi query Prisma (`findAiSummaryBySubmissionId` & `upsertAiSummary`).
  - `src/services/ai-summary.service.ts` — orkestrasi cek otorisasi (`assertSubmissionRecruiter`), cache DB, pengambilan `README.md` (*best-effort*, timeout 3 detik, potongan maks 8000 karakter), pemanggilan Google Gemini REST API langsung via `fetch` (`x-goog-api-key` di header, `responseMimeType: "application/json"`), dan fallback.
  - `src/app/api/submissions/[id]/ai-summary/route.ts` — route handler tipis (`GET` cache-only & `POST` generate/regenerate).
- **Caching & Regenerate:**
  - Hasil ringkasan yang berhasil disimpan ke tabel `ai_summaries` (`submissionId @unique`).
  - Saat panel dibuka (`GET`), frontend membaca cache tanpa memanggil LLM.
  - Pemanggilan ulang LLM hanya dilakukan bila belum ada cache atau recruiter menekan tombol **Regenerate** (`regenerate: true`).
- **Timeout, Retry, dan Fallback Aman:**
  - Setiap pemanggilan ke Gemini dibatasi `AI_TIMEOUT_MS` (default `8000 ms`) menggunakan `AbortController` + `Promise.race`, dengan maksimum `AI_MAX_RETRIES` (default `1`, total maksimal 2 percobaan).
  - Bila `README.md` repositori tidak dapat diakses (privat, 404, atau bukan GitHub), sistem tetap membuat ringkasan berbasis `submission.summary` dan menandai `sourceReadmeFetched: false`.
  - Bila layanan AI gagal, timeout, API key belum dikonfigurasi, `AI_FORCE_FAIL=true`, atau `simulateFailure: true`: backend **tidak** menghapus cache lama di DB dan mengembalikan respons terstruktur `200 OK` dengan `available: false`, `fallbackReason`, serta teks asli `candidateSummary`.
  - Pada UI (`AiSummaryPanel` di `/recruiter/assessments`), teks asli **Ringkasan singkat** kandidat tetap ditampilkan utuh, panel menampilkan penanda *"AI summary tidak tersedia."* beserta tombol **Regenerate**, dan form **Penilaian rubrik** tetap dapat diisi dan disimpan secara normal. Ringkasan AI bersifat informatif dan tidak pernah menghitung skor maupun keputusan tahap.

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
