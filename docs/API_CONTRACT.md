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
| 3 | `POST /api/challenges/[id]/apply` | CANDIDATE | `BERJALAN` + `currentStageId` tahap 1 + `ApplicationStage` `BELUM_KIRIM` |
| 4 | `POST /api/applications/[id]/submissions` | CANDIDATE | Validasi tahap aktif & status `BELUM_KIRIM`; set `MENUNGGU_PENILAIAN` |
| 5 | `GET /api/applications/[id]/progress` | CANDIDATE | Progress tracker (`SELESAI`/`AKTIF`/`TERKUNCI`) + umpan balik kualitatif tanpa skor/rubrik |
| 6 | `POST /api/submissions/[id]/assessments` | RECRUITER | Penilaian atomik + evaluasi kelulusan + lock rubrik + audit log |
| 7 | `GET /api/applications/[id]/audit-logs` | RECRUITER | Riwayat audit log lamaran |
| 8 | `POST /api/applications/[id]/reactivate` | RECRUITER | Reaktivasi `GUGUR` → `BERJALAN` dengan alasan wajib |
| 9 | `GET /api/submissions/[id]/ai-summary` | RECRUITER | Ambil cache `AiSummary` atau `data: null` |
| 10 | `POST /api/submissions/[id]/ai-summary` | RECRUITER | Buat/buat ulang ringkasan AI dengan timeout/retry/fallback |

---

## Detail Kontrak Fitur 4 — Ringkasan AI & Fallback

### 9. `GET /api/submissions/[id]/ai-summary`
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
      "modelUsed": "gemini-2.5-flash",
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

### 10. `POST /api/submissions/[id]/ai-summary`
- **Akses:** `RECRUITER` (pemilik tantangan dari kiriman terkait via `assertSubmissionRecruiter`).
- **Request Body (opsional, boleh kosong `{}`):**
  ```json
  {
    "regenerate": false,
    "simulateFailure": false
  }
  ```
  - `regenerate`: `false` (default) mengembalikan cache DB jika sudah ada; `true` memaksa pemanggilan ulang Gemini dan memperbarui cache di DB.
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
