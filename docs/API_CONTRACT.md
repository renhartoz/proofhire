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

## Milestone 1 (aktif)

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

## Milestone 2 (kontrak sinkronisasi — diimplementasikan per fitur)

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

## Spesifikasi Detail Fungsi Kandidat (Milestone 2 — Fitur 2)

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
