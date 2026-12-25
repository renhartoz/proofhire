# ProofHire — Milestone 2

Seleksi berbasis karya untuk rekrutmen *entry level*: recruiter menyusun tantangan multi-stage beserta rubrik berbobot dan ambang lulus, kandidat melamar lalu mengirim karya pada tahap aktif, sistem menghitung skor dan keputusan kelulusan secara konsisten, dan recruiter dapat meninjau ringkasan AI dengan *fallback* yang aman.

**Aplikasi live:** [https://proofhire.renhartoz.tech](https://proofhire.renhartoz.tech)

Dokumen acuan: `docs/spec.md` (Milestone 1), `docs/spec_m2.md` (Milestone 2), `docs/API_CONTRACT.md` (kontrak API lengkap), dan `docs/ARCHITECTURE_NOTES.md` (catatan arsitektur & refactor).

## Fitur Utama (Milestone 1 + 2)

- **Akun & Akses:** registrasi dengan peran permanen (`CANDIDATE` / `RECRUITER`), login (`bcrypt` + JWT `jose`), cookie `HttpOnly` `proofhire_token`, proteksi route sesuai peran.
- **Tantangan Multi-Stage & Rubrik (Fitur 1):** create challenge + stages + criteria atomik, total bobot wajib tepat 100% per tahap, `passThreshold`, `minScore`, kunci rubrik otomatis setelah penilaian pertama (`409 RUBRIC_LOCKED`).
- **Lamaran & Progress Tracker (Fitur 2):** lamaran unik per tantangan, kirim karya hanya pada tahap aktif, progress tracker kandidat (`SELESAI` / `AKTIF` / `TERKUNCI`) dengan umpan balik kualitatif tanpa membocorkan skor/rubrik.
- **Evaluasi, Audit Log & Reaktivasi (Fitur 3):** penilaian atomik dengan skor berbobot + syarat minimum setiap dimensi, keputusan `BERJALAN` / `GUGUR` / `DITERIMA`, audit log kronologis, reaktivasi lamaran `GUGUR` dengan alasan wajib.
- **Ringkasan AI & Fallback (Fitur 4):** cache ringkasan per kiriman, generate/regenerate melalui Google Gemini dari backend (timeout 8 detik, maks. 1 retry), dan fallback ke ringkasan asli kandidat saat layanan gagal.

## Stack

| Layer | Teknologi |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack, Cache Components) + Tailwind CSS 4 + shadcn/ui + `next-themes` |
| Backend | Next.js Route Handlers (`src/app/api/**`) |
| Database | Supabase PostgreSQL (pooler transaksi port `6543`, direct/session port `5432`) |
| ORM | Prisma 7.10.1 + `@prisma/adapter-pg` |
| Auth | `bcryptjs` + `jose` (JWT HS256) |
| Validasi | `zod` 4 |
| Testing | Vitest |
| AI | Google Gemini REST API (`gemini-flash-lite-latest`) dengan timeout/retry/fallback |

## Menjalankan dari clone baru (setup lokal)

**Prasyarat:** Node.js >= 20.19 (disarankan 22/24/26), npm, akses project Supabase, dan (opsional) API key Google AI Studio untuk ringkasan AI.

```bash
git clone https://github.com/renhartoz/proofhire.git
cd proofhire
npm install                   # postinstall otomatis menjalankan prisma generate
cp .env.example .env          # isi DATABASE_URL, DIRECT_URL, JWT_SECRET, AI_* (lihat di bawah)
npm run db:migrate            # menerapkan migration yang ada ke database
npm run db:seed               # membuat akun & data demo fiktif (idempoten)
npm run dev                   # buka http://localhost:3000
```

Buka `http://localhost:3000` — pengguna yang belum login diarahkan ke `/login`.

### Mengisi `.env`

```env
# Supabase PostgreSQL — Transaction pooler (port 6543) untuk runtime aplikasi
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:6543/postgres?pgbouncer=true&connection_limit=1&uselibpqcompat=true&sslmode=require"

# Supabase PostgreSQL — Direct/Session pooler (port 5432) untuk Prisma Migrate
DIRECT_URL="postgresql://postgres:<password>@<postgres-host>:5432/postgres?uselibpqcompat=true&sslmode=require"

# Autentikasi JWT (minimal 32 karakter acak)
JWT_SECRET="<random-secret-minimal-32-karakter>"
JWT_EXPIRES_IN="7d"

# Integrasi AI (backend-only)
AI_PROVIDER_API_KEY="<google-ai-studio-api-key>"
AI_MODEL="gemini-flash-lite-latest"
AI_TIMEOUT_MS="8000"
AI_MAX_RETRIES="1"
AI_FORCE_FAIL="false"

NODE_ENV="development"
```

- `DATABASE_URL` = **Transaction pooler** (port 6543), `pgbouncer=true`.
- `DIRECT_URL` = **Session pooler** (port 5432, IPv4) atau **Direct connection**, dipakai Prisma CLI untuk migration (DDL tidak dapat lewat transaction pooler).
- Salin URI persis dari Supabase Dashboard → **Connect**; username pooler adalah `postgres.<project-ref>`.
- Pakai `uselibpqcompat=true&sslmode=require` — `sslmode=require` saja dianggap `verify-full` oleh `node-postgres` dan gagal karena sertifikat Supabase bukan CA publik.
- `AI_FORCE_FAIL="true"` atau body `{ "simulateFailure": true }` dipakai untuk mendemonstrasikan jalur fallback AI secara deterministik tanpa memanggil LLM.
- **Penting:** Prisma CLI membaca `.env`, bukan `.env.local`. File `.env` di-ignore Git; hanya `.env.example` yang di-commit. Jangan pernah commit kunci asli.

### Akun seed (fiktif, siap pakai demo)

| Role | Email | Password | Catatan skenario awal |
|---|---|---|---|
| RECRUITER | `recruiter@proofhire.test` | `Recruiter123!` | Pemilik tantangan demo |
| RECRUITER | `recruiter2@proofhire.test` | `Recruiter123!` | Uji batas wewenang lintas recruiter |
| CANDIDATE | `candidate@proofhire.test` | `Candidate123!` | Lamaran `BERJALAN` di tahap Final |
| CANDIDATE | `candidate2@proofhire.test` | `Candidate123!` | Lamaran `GUGUR` di tahap Penyaringan (skor 76, Kualitas Kode 2 < min 3) |

Jalankan ulang `npm run db:seed` kapan pun untuk memastikan akun dan data demo ini ada (idempoten; tidak menghapus data uji tambahan). Seed membuat tantangan **"Full-Stack ProofHire Challenge"** dengan 3 tahap (Penyaringan, Teknis, Final), 7 kriteria, cache ringkasan AI untuk kiriman tahap 1 kandidat 1, dan 6 audit log awal.

## Quick test flow Milestone 2

Gunakan dua sesi browser berbeda (mis. jendela biasa + incognito) karena sesi disimpan di cookie `HttpOnly`.

1. **Recruiter membuat tantangan multi-stage**
   - Login `recruiter@proofhire.test` / `Recruiter123!` → `/recruiter/challenges/new`.
   - Isi informasi tantangan, lalu tambah tahap dan kriteria per tahap. Total bobot setiap tahap wajib tepat 100%; isi ambang lulus (`passThreshold`) dan nilai minimum (`minScore`) tiap kriteria.
   - Klik **Simpan tantangan** → challenge + stages + criteria tersimpan atomik.
2. **Kandidat melamar, mengirim karya, dan memantau progres**
   - Di sesi incognito, login `candidate@proofhire.test` / `Candidate123!` → `/candidate/challenges`.
   - Pilih tantangan → **Lamar tantangan** → kirim tautan repositori + ringkasan (min. 20 karakter) pada tahap aktif.
   - Progress tracker menampilkan tahap `SELESAI` / `AKTIF` / `TERKUNCI`, umpan balik kualitatif setelah dinilai, tanpa skor/rubrik.
   - Ulangi dengan `candidate2@proofhire.test` bila ingin menguji skenario kandidat kedua/GUGUR/reaktivasi.
3. **Recruiter menilai & menguji keputusan**
   - Buka `/recruiter/assessments`, pilih tantangan dan kiriman kandidat, beri nilai 1–5 untuk setiap kriteria.
   - Contoh tepat ambang: bobot 50/25/25 dengan nilai 4/3/3 → `40 + 15 + 15 = 70.00` (lulus bila ambang 70 dan semua dimensi ≥ minimum).
   - Contoh `GUGUR`: bobot 50/25/25 dengan nilai 2/5/5 → total `70.00` tetapi dimensi berbobot 50 dengan minimum 3 bernilai 2 → `GUGUR`.
   - Lulus tahap terakhir (ambang 80, min 4/3, nilai 5/4 → `92.00`) → `DITERIMA`.
   - Klik **Ringkasan & Audit Log** pada header kiriman untuk membuka `/recruiter/applications/[id]`: hasil per tahap, audit log, dan (**jika GUGUR**) tombol **Aktifkan kembali** dengan alasan wajib.
4. **Ringkasan AI & fallback**
   - Di form penilaian, panel **AI summary** membaca cache (`GET`) tanpa memanggil LLM; klik **Generate/Regenerate** untuk memanggil backend (`POST`).
   - Untuk demo fallback, set `AI_FORCE_FAIL="true"` atau kirim `{"simulateFailure": true}` ke `POST /api/submissions/[id]/ai-summary`; ringkasan asli kandidat tetap tampil dan penilaian rubrik tetap dapat disimpan.
5. **Kunci rubrik**
   - Setelah penilaian pertama pada suatu tahap, `isRubricLocked` menjadi `true`; `PATCH /api/challenges/[id]/stages/[stageId]/rubric` mengembalikan `409 RUBRIC_LOCKED`.

Untuk berpindah akun di browser yang sama, panggil `POST /api/auth/logout` (atau hapus cookie `proofhire_token`). Login hanya mengembalikan data `user` dan menaruh token pada cookie `HttpOnly`; guard API juga mendukung header `Authorization: Bearer <token>` bila token diberikan secara manual, tetapi koleksi Postman menggunakan cookie jar otomatis.

## Scripts

| Command | Fungsi |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm test` | Menjalankan seluruh unit test Vitest |
| `npx vitest run --reporter=verbose` | Unit test dengan output verbose |
| `npm run db:generate` | Generate Prisma Client ke `src/generated/prisma` |
| `npm run db:migrate` | `prisma migrate dev` (lokal) |
| `npm run db:seed` | Seed akun & data demo fiktif |

### Verifikasi lokal

```bash
npx vitest run --reporter=verbose
npm run lint
npm run typecheck
npm run build
```

### Koleksi Postman / Newman

Koleksi terpadu Fitur 1–4: [`docs/postman_collection.json`](docs/postman_collection.json) (v2.1, tanpa token/secret nyata; kredensial hanya variabel akun demo fiktif). Jalankan berurutan setelah `npm run db:seed` dan dev server aktif:

```bash
npx newman run docs/postman_collection.json
```

Collection Runner mencakup create challenge multi-stage, zero-leakage kandidat, apply/submission/progress, `STAGE_NOT_ACTIVE`, `INVALID_STATUS_TRANSITION`, `403` lintas kandidat, penilaian tepat ambang 70.00, `GUGUR` karena minimum dimensi, `DITERIMA`, `409 RUBRIC_LOCKED`, `409 ALREADY_ASSESSED`, audit log, reaktivasi, cache/fallback AI. Seed ulang/reset database lokal sebelum full run berikutnya karena data buatan runner tidak dihapus oleh seed; run di production bersifat one-shot.

## Kontrak API (ringkas)

Lihat detail lengkap di [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

| # | Method & Path | Akses | Ringkas |
|---|---|---|---|
| 1 | `POST /api/auth/register` | Publik | Registrasi akun |
| 2 | `POST /api/auth/login` | Publik | Login + cookie `HttpOnly` |
| — | `POST /api/auth/logout` | Publik | Hapus cookie sesi |
| 3 | `GET /api/auth/me` | Terautentikasi | Profil sendiri |
| 4 | `POST /api/challenges` | RECRUITER | Buat tantangan multi-stage + rubrik |
| 5 | `GET /api/challenges` | Terautentikasi | Daftar tantangan sesuai role |
| 6 | `GET /api/challenges/[id]` | Terautentikasi | Detail tantangan (kandidat tanpa rubrik/skor) |
| — | `PATCH /api/challenges/[id]/stages/[stageId]/rubric` | RECRUITER | Ganti rubrik tahap (409 bila terkunci) |
| 7 | `POST /api/challenges/[id]/apply` | CANDIDATE | Lamar tantangan |
| 8 | `POST /api/applications/[id]/submissions` | CANDIDATE | Kirim karya tahap aktif |
| 9 | `GET /api/applications/[id]/progress` | CANDIDATE | Progress tracker kandidat |
| 10 | `POST /api/submissions/[id]/assessments` | RECRUITER | Nilai karya & evaluasi kelulusan tahap |
| 11 | `GET /api/applications/[id]/audit-logs` | RECRUITER | Riwayat audit log lamaran |
| 12 | `POST /api/applications/[id]/reactivate` | RECRUITER | Reaktivasi lamaran `GUGUR` |
| 13 | `GET /api/submissions/[id]/ai-summary` | RECRUITER | Ambil cache ringkasan AI |
| 14 | `POST /api/submissions/[id]/ai-summary` | RECRUITER | Buat/buat ulang ringkasan AI + fallback |

Semua respons memakai envelope di `src/lib/errors.ts`:

```json
{ "success": true, "message": "...", "data": {} }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```

## Struktur folder (ringkas)

```text
src/
├── app/
│   ├── (auth)/login, register
│   ├── candidate/challenges/            # daftar tantangan, lamaran, progress tracker
│   ├── recruiter/
│   │   ├── challenges/new/              # form tantangan multi-stage
│   │   ├── assessments/                 # penilaian rubrik + panel ringkasan AI
│   │   └── applications/[id]/           # ringkasan hasil & audit log + reaktivasi
│   ├── api/                             # seluruh route handler REST
│   ├── globals.css
│   └── layout.tsx
├── components/                          # komponen UI bersama (shadcn/ui + shell)
├── lib/                                 # auth, prisma, errors, scoring, api-client, utils
├── repositories/                        # akses Prisma
├── services/                            # aturan bisnis & transaksi
├── validators/                          # skema Zod
├── __tests__/                           # unit test Vitest
└── proxy.ts                             # guard route Next 16
prisma/
├── schema.prisma                        # 11 entitas M2
├── migrations/                          # migration M1 + M2
└── seed.ts                              # data demo fiktif idempoten
docs/
├── API_CONTRACT.md
├── ARCHITECTURE_NOTES.md
├── spec.md, spec_m2.md
└── postman_collection.json              # koleksi terpadu Fitur 1–4
```

## Aturan implementasi

1. **Route handler tipis**: parsing + validasi Zod + `requireAuth` + panggil service + petakan `AppError` lewat `errorResponse`.
2. **Service** memegang aturan bisnis; **repository** hanya query Prisma; pure logic skor di `src/lib/scoring.ts`.
3. **Jangan** membuat `new PrismaClient()` di luar `src/lib/prisma.ts`.
4. Auth: cookie `proofhire_token` (`HttpOnly`) untuk browser; guard API juga membaca `Authorization: Bearer` bila ada. API tetap otorisasi sendiri; `src/proxy.ts` hanya redirect UX.
5. **Next 16**: file guard bernama `src/proxy.ts` (bukan `middleware.ts`). `context.params` adalah `Promise` — `await context.params`.
6. **Cache Components aktif**: jangan pakai `export const dynamic = "force-dynamic"` di route handler. Route handler yang membaca request/DB otomatis dinamis.
7. TypeScript strict, tanpa `any`. Kandidat tidak boleh menerima `criteria`, `passThreshold`, `minScore`, `isRubricLocked`, atau skor.
8. Jangan commit `.env`, `.env.local`, `src/generated/**`, `.next/**`, `.vercel/**`, atau `.docs/**`.

## Git workflow

- Dilarang push langsung ke `main`. Setiap perubahan melalui branch dan **Pull Request yang direview anggota lain** sebelum merge.
- Branch integrasi M2: `feat/m2-integration` (gabungan Fitur 1–4, koleksi Postman terpadu, dokumentasi, dan penyegaran UI).
- Jika mengubah `prisma/schema.prisma`, sertakan migration baru dan catatan di deskripsi PR.
- Jangan mengubah kontrak API/envelope tanpa kesepakatan tim dan pembaruan `docs/API_CONTRACT.md`.

## Status saat ini

- **Milestone 1 + Milestone 2 (Fitur 1–4) selesai diimplementasikan**: seluruh endpoint API aktif dan teruji unit test (`npm test`), 11 entitas database dengan migration M1 + M2.
- Koleksi Postman terpadu `docs/postman_collection.json` mencakup seluruh skenario Fitur 1–4.
- Aplikasi ter-deploy di Vercel: [https://proofhire.renhartoz.tech](https://proofhire.renhartoz.tech).
- Pengecekan lokal: `npx vitest run --reporter=verbose`, `npm run lint`, `npm run typecheck`, `npm run build`.
