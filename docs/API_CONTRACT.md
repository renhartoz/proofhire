# API Contract — ProofHire (Milestone 1 + Milestone 2)

Kerangka dokumentasi kontrak API. Envelope respons seragam:

```json
{ "success": true, "message": "...", "data": {} }
```

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```

## Kode Error

| HTTP | Kode | Digunakan saat |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | Input tidak valid / total bobot bukan 100% |
| 400 | `STAGE_NOT_ACTIVE` | Kirim karya pada tahap yang belum aktif / sudah lewat |
| 400 | `INVALID_STATUS_TRANSITION` | Kirim karya saat lamaran GUGUR/DITERIMA; reaktivasi bukan lamaran GUGUR |
| 401 | `UNAUTHORIZED` | Token tidak ada / tidak valid |
| 403 | `FORBIDDEN` | Role tidak sesuai atau bukan pemilik resource |
| 404 | `NOT_FOUND` | Resource tidak ditemukan |
| 409 | `CONFLICT` | Duplikat lamaran/kirim |
| 409 | `RUBRIC_LOCKED` | Mutasi rubrik pada tahap yang sudah terkunci |
| 409 | `ALREADY_ASSESSED` | Penilaian ulang pada kiriman yang sudah dinilai |

## Milestone 1

| # | Method & Path | Akses | Ringkas |
| :--- | :--- | :--- | :--- |
| 1 | `POST /api/auth/register` | Publik | Registrasi akun |
| 2 | `POST /api/auth/login` | Publik | Login + cookie `HttpOnly` |
| — | `POST /api/auth/logout` | Publik | Hapus cookie sesi |
| 3 | `GET /api/auth/me` | Terautentikasi | Profil sendiri |
| 4 | `POST /api/challenges` | RECRUITER | Buat tantangan + tahap + rubrik |
| 5 | `GET /api/challenges` | Terautentikasi | Daftar tantangan sesuai role |
| 6 | `GET /api/challenges/[id]` | Terautentikasi | Detail tantangan (kandidat tanpa rubrik/skor) |
| 7 | `POST /api/challenges/[id]/apply` | CANDIDATE | Lamar tantangan |
| 8 | `POST /api/applications/[id]/submissions` | CANDIDATE | Kirim karya tahap aktif |
| 9 | `POST /api/submissions/[id]/assessments` | RECRUITER | Nilai kiriman |

## Milestone 2 (terimplementasi — Fitur 1–4)

| # | Method & Path | Akses | Ringkas |
| :--- | :--- | :--- | :--- |
| 1 | `POST /api/challenges` | RECRUITER | Update multi-stage: `stages[]`, `passThreshold`, `minScore` |
| 2 | `GET /api/challenges`, `GET /api/challenges/[id]` | Terautentikasi | Sertakan `isRubricLocked` untuk recruiter; kandidat tanpa rubrik/ambang/skor |
| 3 | `POST /api/challenges/[id]/apply` | CANDIDATE | Buat `Application(BERJALAN, currentStageId = tahap order 1)` + `ApplicationStage(BELUM_KIRIM)` dalam 1 transaksi; duplikat → `409` |
| 4 | `POST /api/applications/[id]/submissions` | CANDIDATE | Cek kepemilikan (`403`), `BERJALAN` (`400 INVALID_STATUS_TRANSITION`), `stageId === currentStageId` (`400 STAGE_NOT_ACTIVE`), `BELUM_KIRIM` (`409`); set `MENUNGGU_PENILAIAN` |
| 5 | `GET /api/applications/[id]/progress` | CANDIDATE | Progress tracker (`SELESAI`/`AKTIF`/`TERKUNCI`) + `feedback` kualitatif (`Sangat baik`..`Sangat kurang`) tanpa skor, bobot, ambang, atau catatan |
| 6 | `POST /api/submissions/[id]/assessments` | RECRUITER | Penilaian atomik + evaluasi kelulusan + lock rubrik + audit log |
| 7 | `GET /api/applications/[id]/audit-logs` | RECRUITER | Riwayat audit log lamaran |
| 8 | `POST /api/applications/[id]/reactivate` | RECRUITER | Reaktivasi `GUGUR` → `BERJALAN` dengan alasan wajib |
| 9 | `GET /api/submissions/[id]/ai-summary` | RECRUITER | Ambil cache `AiSummary` atau `data: null` |
| 10 | `POST /api/submissions/[id]/ai-summary` | RECRUITER | Buat/buat ulang ringkasan AI dengan timeout/retry/fallback |

> **Status implementasi:** Seluruh endpoint Milestone 2 — **Fitur 1–4** — sudah diimplementasikan: tantangan multi-stage & kunci rubrik (baris 1–2 + `PATCH /api/challenges/[id]/stages/[stageId]/rubric`), lamaran & progress tracker (baris 3–5), penilaian/audit/reaktivasi (baris 6–8), serta ringkasan AI & fallback (baris 9–10). Koleksi pengujian terpadu tersedia di `docs/postman_collection.json`.

## Milestone 2 — Fitur 1 (Terimplementasi): Tantangan Multi-Stage & Kunci Rubrik

Koleksi Postman pendamping: `docs/postman_collection.json` (folder `01 — Auth Recruiter & Fitur 1 Challenges (Recruiter)` dan pengujian zero-leakage kandidat di folder `02 — Fitur 2 Candidate: Apply, Submissions & Progress`).

Semua endpoint memakai envelop standar `{ success, message, data }` / `{ success: false, error }` dan autentikasi cookie `HttpOnly` `proofhire_token` (fallback `Authorization: Bearer <token>` didukung guard). Respons error tidak pernah memuat stack trace.

### 1. `POST /api/challenges` — Buat tantangan multi-stage

- **Akses:** `RECRUITER` (kandidat → `403 FORBIDDEN`; belum login → `401 UNAUTHORIZED`).
- **Validasi body (Zod + service):**
  - `title`: string 3–150; `position`: string 2–100; `description`: string 10–5000 (di-trim).
  - `stages`: array minimal 1 tahap.
  - Per tahap: `name` 2–100; `instructions` 10–5000; `passThreshold` number 0–100; `criteria` array minimal 1.
  - Per kriteria: `name` 2–100; `description` opsional ≤ 500; `weight` integer 1–100; `minScore` integer 1–5.
  - **Total `weight` setiap tahap wajib tepat 100** (bukan 99/101). `maxScore` selalu disimpan `5`.
- **Perilaku:** `order` tahap diberikan server `1..N` sesuai urutan array; challenge + stages + criteria disimpan dalam **satu transaksi atomik** (jika satu tahap gagal validasi, tidak ada data parsial).

**Request contoh:**

```json
{
  "title": "Full-Stack Engineer Challenge",
  "position": "Full-Stack Engineer",
  "description": "Tantangan multi-stage untuk seleksi engineer full-stack.",
  "stages": [
    {
      "name": "Penyaringan",
      "instructions": "Kerjakan studi kasus singkat dan unggah tautan repositori beserta ringkasan.",
      "passThreshold": 70,
      "criteria": [
        { "name": "Kualitas Kode", "description": "Kebersihan kode.", "weight": 40, "minScore": 3 },
        { "name": "Dokumentasi", "description": "Kejelasan README.", "weight": 30, "minScore": 2 },
        { "name": "Fungsionalitas", "weight": 30, "minScore": 3 }
      ]
    },
    {
      "name": "Teknis",
      "instructions": "Bangun endpoint REST sesuai spesifikasi dan sertakan pengujian kasus batas.",
      "passThreshold": 75,
      "criteria": [
        { "name": "Arsitektur API", "weight": 50, "minScore": 3 },
        { "name": "Pengujian & Edge Case", "weight": 50, "minScore": 3 }
      ]
    }
  ]
}
```

**Respons sukses — `201` (`message: "Tantangan berhasil dibuat"`):**

```json
{
  "success": true,
  "message": "Tantangan berhasil dibuat",
  "data": {
    "challenge": {
      "id": "uuid-challenge",
      "recruiterId": "uuid-recruiter",
      "title": "Full-Stack Engineer Challenge",
      "position": "Full-Stack Engineer",
      "description": "Tantangan multi-stage untuk seleksi engineer full-stack.",
      "createdAt": "2026-12-24T00:00:00.000Z",
      "updatedAt": "2026-12-24T00:00:00.000Z",
      "recruiter": { "id": "uuid-recruiter", "name": "Recruiter Demo", "email": "recruiter@proofhire.test" },
      "stages": [
        {
          "id": "uuid-stage-1",
          "challengeId": "uuid-challenge",
          "name": "Penyaringan",
          "instructions": "Kerjakan studi kasus singkat dan unggah tautan repositori beserta ringkasan.",
          "order": 1,
          "passThreshold": 70,
          "isRubricLocked": false,
          "createdAt": "2026-12-24T00:00:00.000Z",
          "criteria": [
            {
              "id": "uuid-criterion-1",
              "stageId": "uuid-stage-1",
              "name": "Kualitas Kode",
              "description": "Kebersihan kode.",
              "weight": 40,
              "minScore": 3,
              "maxScore": 5
            }
          ]
        }
      ]
    }
  }
}
```

`passThreshold` diserialisasi sebagai **number** (mis. `70`, bukan string Decimal `"70"`), `isRubricLocked` boolean, `minScore` integer 1–5.

**Status error:**

| HTTP | Kode | Penyebab |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | JSON tidak valid, field wajib/rentang salah, `stages` kosong, `criteria` kosong, atau total bobot salah satu tahap ≠ 100 (`details[]` memuat `field` seperti `stages.1.criteria`) |
| 401 | `UNAUTHORIZED` | Tidak ada sesi/token valid |
| 403 | `FORBIDDEN` | Role bukan `RECRUITER` |
| 500 | `INTERNAL_ERROR` | Gangguan tak terduga (tanpa detail internal) |

### 2. `GET /api/challenges` dan `GET /api/challenges/[id]` — Daftar & detail dengan visibilitas per role

- **Akses:** terautentikasi (`RECRUITER` atau `CANDIDATE`). `GET /api/challenges/[id]` memvalidasi `id` sebagai UUID (`400 VALIDATION_ERROR` bila format salah).
- **Recruiter — `GET /api/challenges` (`200`, `data.challenges[]`):** hanya tantangan miliknya, terurut `createdAt DESC`. Setiap item memuat field challenge, `stages[]` (dengan `passThreshold` number, `isRubricLocked`, `criteria[]` lengkap berisi `weight`/`minScore`/`maxScore`), dan `applicationCount`.
- **Recruiter — `GET /api/challenges/[id]` (`200`, `data.challenge`):** detail miliknya dengan `stages[]` + `criteria[]` lengkap, `recruiter`, `applications[]` (kandidat, submissions, dan `assessment` bila ada dengan `totalScore` number). Tantangan milik recruiter lain → `403 FORBIDDEN`; tidak ada → `404 NOT_FOUND`.
- **Kandidat — `GET /api/challenges` (`200`, `data.challenges[]`):** semua tantangan terurut `createdAt DESC`, setiap item berisi `id`, `title`, `position`, `description`, `createdAt`, `updatedAt`, `recruiter: { id, name }`, `stages[]: { id, name, instructions, order }`, dan `myApplication: { id, status, createdAt, updatedAt } | null` (lamaran miliknya sendiri). **Tidak boleh memuat** `criteria`, `passThreshold`, `minScore`, `isRubricLocked`, `scores`, atau data lamaran/kiriman kandidat lain.
- **Kandidat — `GET /api/challenges/[id]` (`200`, `data.challenge`):** field challenge + `recruiter: { id, name }` + `stages[]: { id, name, instructions, order }` + `myApplication` (dengan `submissions[]` miliknya: `id`, `stageId`, `repositoryUrl`, `summary`, `submittedAt`) atau `null`. Tidak ada `criteria`, `passThreshold`, `minScore`, `isRubricLocked`, maupun `assessment`/`scores`/`totalScore`. Tidak ada → `404 NOT_FOUND`.

Contoh bentuk item kandidat (list):

```json
{
  "success": true,
  "message": "Daftar tantangan berhasil diambil",
  "data": {
    "challenges": [
      {
        "id": "uuid-challenge",
        "title": "Full-Stack Engineer Challenge",
        "position": "Full-Stack Engineer",
        "description": "Tantangan multi-stage untuk seleksi engineer full-stack.",
        "createdAt": "2026-12-24T00:00:00.000Z",
        "updatedAt": "2026-12-24T00:00:00.000Z",
        "recruiter": { "id": "uuid-recruiter", "name": "Recruiter Demo" },
        "stages": [{ "id": "uuid-stage-1", "name": "Penyaringan", "instructions": "...", "order": 1 }],
        "myApplication": null
      }
    ]
  }
}
```

### 3. `PATCH /api/challenges/[id]/stages/[stageId]/rubric` — Ganti rubrik tahap (sadar kunci)

- **Akses:** `RECRUITER` pemilik challenge. `id` dan `stageId` wajib UUID (`400 VALIDATION_ERROR` bila tidak).
- **Request body:** `{ "criteria": [ { "name": "...", "description": "...", "weight": 50, "minScore": 3 }, ... ] }` — aturan field sama dengan create; `criteria` minimal 1 dan **total `weight` wajib tepat 100**.
- **Perilaku:**
  - Jika `stage.isRubricLocked === true` → **`409 RUBRIC_LOCKED`** (`"Rubrik tahap sudah terkunci dan tidak dapat diubah"`) tanpa perubahan data di DB. Pemeriksaan kunci juga diulang di dalam transaksi sebelum mengganti criteria.
  - Jika belum terkunci, seluruh criteria tahap diganti dalam satu transaksi. Endpoint **tidak pernah mengubah** `order`, `name`, `instructions`, maupun `passThreshold` tahap.
  - Tahap yang tidak ada atau bukan milik challenge pada path → `404 NOT_FOUND`; challenge yang tidak ada → `404 NOT_FOUND`; milik recruiter lain → `403 FORBIDDEN`.

**Request contoh (stage unlocked):**

```json
{
  "criteria": [
    { "name": "Kualitas Kode", "description": "Kebersihan kode.", "weight": 50, "minScore": 3 },
    { "name": "Dokumentasi", "description": "Kejelasan README.", "weight": 25, "minScore": 2 },
    { "name": "Fungsionalitas", "weight": 25, "minScore": 3 }
  ]
}
```

**Respons sukses — `200` (`message: "Rubrik tahap berhasil diperbarui"`):**

```json
{
  "success": true,
  "message": "Rubrik tahap berhasil diperbarui",
  "data": {
    "stage": {
      "id": "uuid-stage-1",
      "challengeId": "uuid-challenge",
      "name": "Penyaringan",
      "instructions": "...",
      "order": 1,
      "passThreshold": 70,
      "isRubricLocked": false,
      "createdAt": "2026-12-24T00:00:00.000Z",
      "criteria": [
        {
          "id": "uuid-criterion-baru",
          "stageId": "uuid-stage-1",
          "name": "Kualitas Kode",
          "description": "Kebersihan kode.",
          "weight": 50,
          "minScore": 3,
          "maxScore": 5
        }
      ]
    }
  }
}
```

**Respons gagal — `409`:**

```json
{
  "success": false,
  "error": {
    "code": "RUBRIC_LOCKED",
    "message": "Rubrik tahap sudah terkunci dan tidak dapat diubah"
  }
}
```

| HTTP | Kode | Penyebab |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | UUID tidak valid, JSON/body tidak valid, `criteria` kosong, field kriteria salah, atau total bobot ≠ 100 |
| 401 | `UNAUTHORIZED` | Tidak ada sesi/token valid |
| 403 | `FORBIDDEN` | Role bukan `RECRUITER` atau challenge milik recruiter lain |
| 404 | `NOT_FOUND` | Challenge atau stage tidak ditemukan (termasuk stage yang bukan bagian dari challenge pada path) |
| 409 | `RUBRIC_LOCKED` | Tahap sudah terkunci (`isRubricLocked = true`); kriteria tidak berubah |

> **Catatan prasyarat pengujian kunci:** Fitur 1 tidak menyediakan endpoint untuk mengunci tahap; `isRubricLocked` di-set `true` oleh alur penilaian pertama (Fitur 3) atau langsung di DB untuk pengujian (`UPDATE stages SET is_rubric_locked = true WHERE id = '<stageId>';`).

## Spesifikasi Detail Fungsi Kandidat (Milestone 2 — Fitur 2)

Koleksi Postman pendamping: `docs/postman_collection.json` (folder `02 — Fitur 2 Candidate: Apply, Submissions & Progress`).

### M2 #3 — Lamar Tantangan
- **Method & Path:** `POST /api/challenges/[id]/apply`
- **Peran yang Berwenang:** `CANDIDATE` (wajib terautentikasi melalui cookie `proofhire_token` atau header `Authorization: Bearer`)
- **Struktur Request:**
  - **Path Parameter:** `id` (string, ID tantangan tujuan)
  - **Request Body:** Tidak ada (identitas kandidat diambil dari JWT `user.id`)
- **Contoh Response Sukses (`201 Created`):**
```json
{
  "success": true,
  "message": "Lamaran berhasil dikirim",
  "data": {
    "id": "b1000000-0000-4000-8000-000000000001",
    "challengeId": "a0000000-0000-4000-8000-000000000001",
    "status": "BERJALAN",
    "currentStageId": "a0000000-0000-4000-8000-000000000101",
    "createdAt": "2026-12-24T05:00:00.000Z"
  }
}
```
- **Daftar Status Code & Penyebab:**
  - `201`: Lamaran berhasil dibuat (`BERJALAN`, `currentStageId` mengarah ke tahap `order = 1`, dan baris `ApplicationStage` berstatus `BELUM_KIRIM` dibuat dalam satu transaksi).
  - `401 UNAUTHORIZED`: Token autentikasi tidak ditemukan, tidak valid/kedaluwarsa, atau `candidateId` tidak ditemukan di tabel `users` (error FK `P2003`).
  - `403 FORBIDDEN`: Pengguna tidak memiliki peran `CANDIDATE`.
  - `404 NOT_FOUND`: Tantangan tidak ditemukan, atau tahap awal (`order = 1`) pada tantangan tersebut tidak ditemukan.
  - `409 CONFLICT`: Kandidat sudah pernah melamar tantangan yang sama (dicegah oleh pengecekan awal dan constraint unik `challengeId_candidateId` / error Prisma `P2002`).

### M2 #4 — Kirim Karya Tahap Aktif
- **Method & Path:** `POST /api/applications/[id]/submissions`
- **Peran yang Berwenang:** `CANDIDATE` (harus merupakan pemilik lamaran terkait)
- **Struktur Request:**
  - **Path Parameter:** `id` (string, ID lamaran)
  - **Request Body (JSON):**
    - `repositoryUrl` (string, wajib, di-`trim`, 1–500 karakter, harus URL absolut `https://` dengan hostname valid)
    - `summary` (string, wajib, di-`trim`, 20–1000 karakter)
    - `stageId` (string, opsional, di-`trim`, min 1 karakter; jika dikirim, wajib sama dengan `application.currentStageId`)
- **Contoh Response Sukses (`201 Created`):**
```json
{
  "success": true,
  "message": "Karya berhasil dikirim",
  "data": {
    "id": "c1000000-0000-4000-8000-000000000001",
    "applicationId": "b1000000-0000-4000-8000-000000000001",
    "repositoryUrl": "https://github.com/kandidat/proofhire-solution",
    "summary": "Implementasi REST API multi-tahap lengkap dengan validasi Zod dan unit test.",
    "submittedAt": "2026-12-24T05:10:00.000Z"
  }
}
```
- **Daftar Status Code & Penyebab:**
  - `201`: Kiriman karya berhasil disimpan pada `currentStageId` dan status `ApplicationStage` diperbarui menjadi `MENUNGGU_PENILAIAN` dalam satu transaksi.
  - `400 VALIDATION_ERROR`: Payload bukan objek JSON yang valid, `repositoryUrl` bukan URL `https://` valid atau melebihi 500 karakter, `summary` di luar 20–1000 karakter, atau `stageId` berupa string kosong.
  - `400 INVALID_STATUS_TRANSITION`: Status lamaran bukan `BERJALAN` (misalnya `GUGUR` atau `DITERIMA`).
  - `400 STAGE_NOT_ACTIVE`: `stageId` yang dikirim pada body tidak sama dengan `application.currentStageId`.
  - `401 UNAUTHORIZED`: Token autentikasi tidak ditemukan, tidak valid, atau kedaluwarsa.
  - `403 FORBIDDEN`: Peran bukan `CANDIDATE`, atau lamaran bukan milik kandidat pemanggil (`assertApplicationCandidate`).
  - `404 NOT_FOUND`: Lamaran dengan `id` tersebut tidak ditemukan.
  - `409 CONFLICT`: Baris `ApplicationStage` untuk tahap aktif tidak ditemukan, statusnya bukan `BELUM_KIRIM`, atau terjadi pelanggaran unique constraint `(applicationId, stageId)` (Prisma `P2002`).

### M2 #5 — Progress Tracker Kandidat
- **Method & Path:** `GET /api/applications/[id]/progress`
- **Peran yang Berwenang:** `CANDIDATE` (harus merupakan pemilik lamaran terkait)
- **Struktur Request:**
  - **Path Parameter:** `id` (string, ID lamaran)
  - **Request Body:** Tidak ada
- **Contoh Response Sukses (`200 OK`):**
```json
{
  "success": true,
  "message": "Progres lamaran berhasil diambil",
  "data": {
    "application": {
      "id": "b1000000-0000-4000-8000-000000000001",
      "status": "BERJALAN"
    },
    "position": {
      "current": 2,
      "total": 3
    },
    "activeStage": {
      "id": "a0000000-0000-4000-8000-000000000102",
      "order": 2,
      "name": "Teknis",
      "instructions": "Bangun API endpoint dan tulis unit test.",
      "canSubmit": true
    },
    "stages": [
      {
        "id": "a0000000-0000-4000-8000-000000000101",
        "order": 1,
        "name": "Penyaringan",
        "label": "SELESAI",
        "progress": "DINILAI",
        "result": "LOLOS",
        "submittedAt": "2026-12-20T08:00:00.000Z",
        "notContinued": false,
        "feedback": [
          { "dimension": "Kualitas Kode", "level": "Baik" },
          { "dimension": "Dokumentasi", "level": "Sangat baik" }
        ]
      },
      {
        "id": "a0000000-0000-4000-8000-000000000102",
        "order": 2,
        "name": "Teknis",
        "label": "AKTIF",
        "progress": "BELUM_KIRIM",
        "result": null,
        "submittedAt": null,
        "notContinued": false,
        "feedback": null
      },
      {
        "id": "a0000000-0000-4000-8000-000000000103",
        "order": 3,
        "name": "Final",
        "label": "TERKUNCI",
        "progress": null,
        "result": null,
        "submittedAt": null,
        "notContinued": false,
        "feedback": null
      }
    ]
  }
}
```
- **Daftar Status Code & Penyebab:**
  - `200`: Data progres lamaran berhasil dikembalikan beserta label tahap (`SELESAI` / `AKTIF` / `TERKUNCI`), progres tahap, hasil (`LOLOS` / `TIDAK_LOLOS` / `null`), serta `feedback` kualitatif (`Sangat baik`, `Baik`, `Cukup`, `Kurang`, `Sangat kurang`) tanpa angka skor, `totalScore`, bobot, ambang lulus, nilai minimum, `notes`, maupun `decisionReason`.
  - `401 UNAUTHORIZED`: Token autentikasi tidak ditemukan, tidak valid, atau kedaluwarsa.
  - `403 FORBIDDEN`: Peran bukan `CANDIDATE`, atau lamaran bukan milik kandidat pemanggil (`assertApplicationCandidate`).
  - `404 NOT_FOUND`: Lamaran dengan `id` tersebut tidak ditemukan.

## Milestone 2 — Fitur 3 (Terimplementasi): Penilaian, Audit Log & Reaktivasi

Koleksi Postman pendamping: `docs/postman_collection.json` (folder `03 — Fitur 3 Assessment, Audit Log & Reactivation`).

Semua endpoint memakai envelop standar `{ success, message, data }` / `{ success: false, error }` dan autentikasi cookie `HttpOnly` `proofhire_token` (fallback `Authorization: Bearer <token>` didukung guard). Respons error tidak pernah memuat stack trace.

### M2 #6 — `POST /api/submissions/[id]/assessments` — Nilai karya & evaluasi tahap

- **Akses:** `RECRUITER` pemilik tantangan dari kiriman terkait (`assertSubmissionRecruiter`; bukan pemilik → `403 FORBIDDEN`).
- **Path Parameter:** `id` wajib UUID kiriman (`400 VALIDATION_ERROR` bila format salah).
- **Request Body (JSON):**
  - `scores` (array minimal 1): setiap item berisi:
    - `criterionId` (UUID kriteria tahap; wajib termasuk rubrik tahap kiriman),
    - `score` (integer `1..5`),
    - `qualitativeFeedback` (opsional, string ≤ 1000 karakter atau `null`).
  - `qualitativeFeedback` (opsional, string ≤ 2000 karakter atau `null`): ringkasan umpan balik kualitatif untuk kandidat.
  - `notes` (opsional, string ≤ 2000 karakter atau `null`): catatan internal recruiter (tidak ditampilkan ke kandidat).
  - Setiap kriteria tahap wajib diisi tepat satu kali; kriteria duplikat, tidak dikenal, atau tidak lengkap → `400 VALIDATION_ERROR` dengan `details[]`.
- **Aturan evaluasi & transaksi atomik:**
  - Skor berbobot: `round(SUM(weight_i * score_i / maxScore_i), 2)` (lihat `docs/ARCHITECTURE_NOTES.md` §3).
  - Lulus tahap jika `totalScore >= passThreshold` **dan** setiap `score_i >= minScore_i`.
  - `outcome`: `ADVANCE` (masih ada tahap berikutnya, lamaran tetap `BERJALAN` dan `currentStageId` maju), `ACCEPTED` (tahap akhir lulus → lamaran `DITERIMA`), atau `REJECTED` (lamaran `GUGUR`).
  - Dalam **satu transaksi**: simpan `Assessment` + `AssessmentScore[]`, set `Stage.isRubricLocked = true`, set `ApplicationStage` tahap ini menjadi `DINILAI`, perbarui `Application` (`currentStageId`/status), buat `ApplicationStage` tahap berikutnya berstatus `BELUM_KIRIM` bila `ADVANCE`, dan tulis `AuditLog` (`ASSESSMENT` oleh recruiter + `STAGE_ADVANCE`/`FINAL_DECISION` oleh `SYSTEM`).
- **Respons sukses — `201 Created` (`message: "Penilaian berhasil disimpan"`):**
```json
{
  "success": true,
  "message": "Penilaian berhasil disimpan",
  "data": {
    "id": "d0000000-0000-4000-8000-000000000001",
    "submissionId": "c1000000-0000-4000-8000-000000000001",
    "stageId": "a0000000-0000-4000-8000-000000000101",
    "stageName": "Penyaringan",
    "recruiterId": "a0000000-0000-4000-8000-000000000011",
    "totalScore": 70,
    "passed": true,
    "outcome": "ADVANCE",
    "applicationStatus": "BERJALAN",
    "nextStage": {
      "id": "a0000000-0000-4000-8000-000000000102",
      "name": "Teknis",
      "order": 2
    },
    "decisionReason": "Lulus tahap Penyaringan (skor 70 >= ambang 70, seluruh dimensi memenuhi minimum); lanjut ke Teknis.",
    "qualitativeFeedback": "Fondasi rapi dan terdokumentasi.",
    "notes": "Lanjut ke tahap teknis.",
    "assessedAt": "2026-12-24T05:20:00.000Z",
    "scores": [
      {
        "id": "e0000000-0000-4000-8000-000000000001",
        "criterionId": "a0000000-0000-4000-8000-000000000201",
        "criterionName": "Kualitas Kode",
        "weight": 50,
        "maxScore": 5,
        "score": 4,
        "weightedContribution": 40,
        "qualitativeFeedback": null
      },
      {
        "id": "e0000000-0000-4000-8000-000000000002",
        "criterionId": "a0000000-0000-4000-8000-000000000202",
        "criterionName": "Dokumentasi",
        "weight": 25,
        "maxScore": 5,
        "score": 3,
        "weightedContribution": 15,
        "qualitativeFeedback": null
      },
      {
        "id": "e0000000-0000-4000-8000-000000000003",
        "criterionId": "a0000000-0000-4000-8000-000000000203",
        "criterionName": "Fungsionalitas",
        "weight": 25,
        "maxScore": 5,
        "score": 3,
        "weightedContribution": 15,
        "qualitativeFeedback": null
      }
    ]
  }
}
```
- **Daftar Status Code & Penyebab:**
  - `201`: Penilaian tersimpan dan transisi tahap/status + audit log berhasil.
  - `400 VALIDATION_ERROR`: UUID kiriman/body tidak valid, skor di luar 1–5, kriteria duplikat/tidak lengkap, rubrik tahap kosong, atau `qualitativeFeedback`/`notes` melebihi batas.
  - `400 INVALID_STATUS_TRANSITION`: Lamaran tidak sedang `BERJALAN` (mis. `GUGUR`/`DITERIMA`) atau status/tahap aktif sudah berubah bersamaan.
  - `400 STAGE_NOT_ACTIVE`: Kiriman bukan pada tahap aktif lamaran saat ini.
  - `401 UNAUTHORIZED`: Token tidak ada/tidak valid.
  - `403 FORBIDDEN`: Bukan recruiter atau bukan pemilik tantangan kiriman.
  - `404 NOT_FOUND`: Kiriman tidak ditemukan.
  - `409 ALREADY_ASSESSED`: Kiriman sudah pernah dinilai (unique `submissionId`).

### M2 #7 — `GET /api/applications/[id]/audit-logs` — Riwayat audit log lamaran

- **Akses:** `RECRUITER` pemilik tantangan lamaran (`assertApplicationRecruiter`; bukan pemilik → `403 FORBIDDEN`).
- **Path Parameter:** `id` wajib UUID lamaran (`400 VALIDATION_ERROR` bila format salah).
- **Perilaku:** Mengembalikan riwayat perubahan status/perpindahan tahap terurut kronologis menurun (`createdAt DESC`, lalu `id DESC`), termasuk entri `ASSESSMENT`, `STAGE_ADVANCE`, `FINAL_DECISION`, dan `REACTIVATION`.
- **Respons sukses — `200 OK` (`message: "Riwayat audit log berhasil diambil"`):**
```json
{
  "success": true,
  "message": "Riwayat audit log berhasil diambil",
  "data": {
    "applicationId": "b1000000-0000-4000-8000-000000000001",
    "applicationStatus": "GUGUR",
    "currentStageId": "a0000000-0000-4000-8000-000000000101",
    "logs": [
      {
        "id": "f0000000-0000-4000-8000-000000000002",
        "applicationId": "b1000000-0000-4000-8000-000000000001",
        "actorType": "SYSTEM",
        "actor": null,
        "actionType": "FINAL_DECISION",
        "fromStatus": "BERJALAN",
        "toStatus": "GUGUR",
        "fromStage": { "id": "a0000000-0000-4000-8000-000000000101", "name": "Penyaringan", "order": 1 },
        "toStage": { "id": "a0000000-0000-4000-8000-000000000101", "name": "Penyaringan", "order": 1 },
        "reason": "Gugur pada tahap Penyaringan: dimensi berikut di bawah nilai minimum: Kualitas Kode (nilai 2 < minimum 3).",
        "createdAt": "2026-12-24T05:20:00.001Z"
      },
      {
        "id": "f0000000-0000-4000-8000-000000000001",
        "applicationId": "b1000000-0000-4000-8000-000000000001",
        "actorType": "RECRUITER",
        "actor": {
          "id": "a0000000-0000-4000-8000-000000000011",
          "name": "Recruiter Fiktif",
          "email": "recruiter@proofhire.test",
          "role": "RECRUITER"
        },
        "actionType": "ASSESSMENT",
        "fromStatus": "BERJALAN",
        "toStatus": "BERJALAN",
        "fromStage": { "id": "a0000000-0000-4000-8000-000000000101", "name": "Penyaringan", "order": 1 },
        "toStage": { "id": "a0000000-0000-4000-8000-000000000101", "name": "Penyaringan", "order": 1 },
        "reason": "Penilaian tahap Penyaringan disimpan (skor 70, ambang 70).",
        "createdAt": "2026-12-24T05:20:00.000Z"
      }
    ]
  }
}
```
- **Daftar Status Code & Penyebab:**
  - `200`: Riwayat audit log dikembalikan.
  - `400 VALIDATION_ERROR`: UUID lamaran tidak valid.
  - `401 UNAUTHORIZED`: Token tidak ada/tidak valid.
  - `403 FORBIDDEN`: Bukan recruiter atau bukan pemilik tantangan lamaran.
  - `404 NOT_FOUND`: Lamaran tidak ditemukan.

### M2 #8 — `POST /api/applications/[id]/reactivate` — Aktivasi kembali lamaran `GUGUR`

- **Akses:** `RECRUITER` pemilik tantangan lamaran (`assertApplicationRecruiter`; bukan pemilik → `403 FORBIDDEN`).
- **Path Parameter:** `id` wajib UUID lamaran (`400 VALIDATION_ERROR` bila format salah).
- **Request Body (JSON):**
```json
{
  "reason": "Kandidat akan ditinjau ulang setelah perbaikan karya."
}
```
  - `reason`: string wajib, di-`trim`, 5–1000 karakter.
- **Perilaku:** Hanya lamaran berstatus `GUGUR` yang dapat diaktifkan kembali (`400 INVALID_STATUS_TRANSITION` untuk status lain). Dalam satu transaksi: `Application.status` menjadi `BERJALAN` (pada `currentStageId` yang sama; `ApplicationStage` dan kiriman/penilaian sebelumnya tetap tercatat) dan tulis `AuditLog` dengan `actionType: "REACTIVATION"`, `actorType: "RECRUITER"`, `fromStatus: "GUGUR"`, `toStatus: "BERJALAN"`.
- **Respons sukses — `200 OK` (`message: "Lamaran berhasil diaktifkan kembali"`):**
```json
{
  "success": true,
  "message": "Lamaran berhasil diaktifkan kembali",
  "data": {
    "applicationId": "b1000000-0000-4000-8000-000000000001",
    "status": "BERJALAN",
    "currentStageId": "a0000000-0000-4000-8000-000000000101",
    "updatedAt": "2026-12-24T05:30:00.000Z",
    "auditLog": {
      "id": "f0000000-0000-4000-8000-000000000003",
      "applicationId": "b1000000-0000-4000-8000-000000000001",
      "actorType": "RECRUITER",
      "actor": {
        "id": "a0000000-0000-4000-8000-000000000011",
        "name": "Recruiter Fiktif",
        "email": "recruiter@proofhire.test",
        "role": "RECRUITER"
      },
      "actionType": "REACTIVATION",
      "fromStatus": "GUGUR",
      "toStatus": "BERJALAN",
      "fromStage": { "id": "a0000000-0000-4000-8000-000000000101", "name": "Penyaringan", "order": 1 },
      "toStage": { "id": "a0000000-0000-4000-8000-000000000101", "name": "Penyaringan", "order": 1 },
      "reason": "Kandidat akan ditinjau ulang setelah perbaikan karya.",
      "createdAt": "2026-12-24T05:30:00.000Z"
    }
  }
}
```
- **Daftar Status Code & Penyebab:**
  - `200`: Lamaran berhasil diaktifkan kembali dan audit log `REACTIVATION` tercatat.
  - `400 VALIDATION_ERROR`: UUID/body tidak valid atau `reason` kurang dari 5 / melebihi 1000 karakter.
  - `400 INVALID_STATUS_TRANSITION`: Lamaran bukan berstatus `GUGUR` (atau status berubah bersamaan).
  - `401 UNAUTHORIZED`: Token tidak ada/tidak valid.
  - `403 FORBIDDEN`: Bukan recruiter atau bukan pemilik tantangan lamaran.
  - `404 NOT_FOUND`: Lamaran tidak ditemukan.

## Milestone 2 — Fitur 4 (Terimplementasi): Ringkasan AI & Fallback

Koleksi Postman pendamping: `docs/postman_collection.json` (folder `04 — Fitur 4 AI Summary & Fallback`).

### M2 #9 — `GET /api/submissions/[id]/ai-summary`
- **Akses:** `RECRUITER` (pemilik tantangan dari kiriman terkait via `assertSubmissionRecruiter`).
- **Perilaku:** Mengambil cache `AiSummary` dari database tanpa memanggil layanan LLM.
- **Respons `200 OK` (cache tersedia):**
  ```json
  {
    "success": true,
    "message": "Ringkasan AI berhasil diambil dari cache",
    "data": {
      "id": "a0000000-0000-4000-8000-000000000701",
      "submissionId": "a0000000-0000-4000-8000-000000000401",
      "mentionedStack": ["Next.js", "TypeScript", "Prisma", "PostgreSQL"],
      "claimedFeatures": [
        "Autentikasi berbasis cookie HttpOnly",
        "Manajemen tantangan dan rubrik berbobot"
      ],
      "manualVerificationItems": [
        "Verifikasi konfigurasi cookie dan sesi JWT",
        "Jalankan migration pada database kosong"
      ],
      "sourceReadmeFetched": true,
      "modelUsed": "gemini-flash-lite-latest",
      "generatedAt": "2026-12-19T01:05:00.000Z",
      "updatedAt": "2026-12-19T01:05:00.000Z"
    }
  }
  ```
- **Respons `200 OK` (belum ada cache):**
  ```json
  {
    "success": true,
    "message": "Ringkasan AI belum tersedia untuk kiriman ini",
    "data": null
  }
  ```
- **Error:** `400 VALIDATION_ERROR` (UUID tidak valid), `401 UNAUTHORIZED`, `403 FORBIDDEN` (bukan recruiter / bukan pemilik tantangan), `404 NOT_FOUND` (kiriman tidak ditemukan).

### M2 #10 — `POST /api/submissions/[id]/ai-summary`
- **Akses:** `RECRUITER` (pemilik tantangan dari kiriman terkait via `assertSubmissionRecruiter`).
- **Request Body (opsional, boleh kosong `{}`):**
  ```json
  {
    "regenerate": false,
    "simulateFailure": false
  }
  ```
  - `regenerate`: `false` (default) mengembalikan cache DB jika sudah ada; `true` memaksa pemanggilan ulang layanan AI (Gemini) dan memperbarui cache di DB.
  - `simulateFailure`: `true` memaksa jalur fallback secara deterministik untuk pengujian/demo (selain env `AI_FORCE_FAIL="true"`).
- **Respons `200 OK` (berhasil / dari cache):**
  ```json
  {
    "success": true,
    "message": "Ringkasan AI berhasil dibuat",
    "data": {
      "available": true,
      "cached": false,
      "summary": {
        "id": "...",
        "submissionId": "...",
        "mentionedStack": ["Next.js", "Prisma"],
        "claimedFeatures": ["API multi-stage dengan validasi Zod"],
        "manualVerificationItems": ["Verifikasi transaksi Prisma atomik"],
        "sourceReadmeFetched": false,
        "modelUsed": "gemini-flash-lite-latest",
        "generatedAt": "2026-12-24T02:10:00.000Z",
        "updatedAt": "2026-12-24T02:10:00.000Z"
      },
      "candidateSummary": "Ringkasan asli yang dikirim kandidat...",
      "repositoryUrl": "https://github.com/..."
    }
  }
  ```
- **Respons `200 OK` (fallback saat layanan AI gagal / timeout / `AI_FORCE_FAIL=true`):**
  ```json
  {
    "success": true,
    "message": "Ringkasan AI tidak tersedia, menampilkan ringkasan asli kandidat",
    "data": {
      "available": false,
      "cached": false,
      "summary": null,
      "fallbackReason": "Layanan AI melebihi batas waktu atau tidak tersedia saat ini. Gunakan ringkasan asli kandidat untuk melanjutkan penilaian.",
      "candidateSummary": "Ringkasan asli yang dikirim kandidat...",
      "repositoryUrl": "https://github.com/..."
    }
  }
  ```
- **Error:** `400 VALIDATION_ERROR` (UUID/body tidak valid), `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`.
