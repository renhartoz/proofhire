# ProofHire — Milestone 1

Seleksi berbasis karya: recruiter menyusun tantangan + rubrik berbobot, kandidat mengirim karya, recruiter menilai dengan rubrik yang sama.

Dokumen acuan: **Milestone 1 Technical Document** (PRD, guideline, dan spesifikasi teknis) dibagikan terpisah oleh tim. Kontrak API, status code, dan aturan bisnis mengikuti dokumen tersebut.

## Stack

| Layer | Teknologi |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack, Cache Components) + Tailwind CSS 4 |
| Backend | Next.js Route Handlers (`src/app/api/**`) |
| Database | Supabase PostgreSQL |
| ORM | Prisma 7.10.1 + `@prisma/adapter-pg` |
| Auth | `bcryptjs` + `jose` (JWT HS256) |
| Validasi | `zod` 4 |

## Menjalankan dari clone baru (setup lokal)

**Prasyarat:** Node.js >= 20.19 (disarankan 22/24/26), npm, dan akses ke project Supabase (connection string).

```bash
git clone https://github.com/renhartoz/proofhire.git
cd proofhire
npm install                   # postinstall otomatis menjalankan prisma generate
cp .env.example .env          # isi DATABASE_URL, DIRECT_URL, JWT_SECRET
npm run db:migrate            # menerapkan migration yang ada ke database
npm run db:seed               # membuat 2 akun fiktif untuk pengujian
npm run dev                   # buka http://localhost:3000
```

Buka `http://localhost:3000` — pengguna yang belum login akan diarahkan ke `/login`.

### Mengisi `.env`

```env
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:6543/postgres?pgbouncer=true&uselibpqcompat=true&sslmode=require"
DIRECT_URL="postgresql://postgres.<project-ref>:<password>@<pooler-host>:5432/postgres?uselibpqcompat=true&sslmode=require"
JWT_SECRET="<random-secret-minimal-32-karakter>"
JWT_EXPIRES_IN="7d"
NODE_ENV="development"
```

- `DATABASE_URL` = **Transaction pooler** (port 6543), `pgbouncer=true`.
- `DIRECT_URL` = **Session pooler** (port 5432, IPv4) atau **Direct connection**, dipakai Prisma CLI untuk migration.
- Salin URI persis dari Supabase Dashboard → **Connect**; username pooler adalah `postgres.<project-ref>`.
- Pakai `uselibpqcompat=true&sslmode=require` — `sslmode=require` saja dianggap `verify-full` oleh `node-postgres` dan gagal karena sertifikat Supabase bukan CA publik.
- **Penting:** Prisma CLI membaca `.env`, bukan `.env.local`. File `.env` di-ignore Git; hanya `.env.example` yang di-commit.

### Akun seed

| Role | Email | Password |
|---|---|---|
| RECRUITER | `recruiter@proofhire.test` | `Recruiter123!` |
| CANDIDATE | `candidate@proofhire.test` | `Candidate123!` |

Jalankan ulang `npm run db:seed` kapan pun untuk memastikan akun ini ada (idempoten).

## Walkthrough 1 siklus seleksi (lokal)

Gunakan dua sesi browser berbeda (misalnya jendela biasa + incognito) karena sesi disimpan di cookie `HttpOnly`.

1. **Recruiter membuat tantangan**
   - Login sebagai `recruiter@proofhire.test` / `Recruiter123!` → otomatis masuk `/recruiter/challenges/new`.
   - Isi judul, posisi, deskripsi, dan instruksi tahap 1.
   - Susun rubrik dengan beberapa kriteria; total bobot **wajib tepat 100%** (contoh: 30% dan 70%).
   - Klik **Simpan tantangan** → tantangan + tahap 1 + kriteria tersimpan.
2. **Kandidat melamar dan mengirim karya**
   - Di sesi incognito, login sebagai `candidate@proofhire.test` / `Candidate123!` → masuk `/candidate/challenges`.
   - Pilih tantangan (kandidat tidak melihat rubrik/skor), klik **Lamar**.
   - Kirim tautan repositori `https://...` dan ringkasan singkat (minimal 20 karakter) → muncul konfirmasi **"Karya terkirim"**.
3. **Recruiter menilai**
   - Kembali ke sesi recruiter, buka `/recruiter/assessments`.
   - Pilih tantangan dan kiriman kandidat, beri nilai 1–5 untuk setiap kriteria.
   - Contoh: bobot 30% diberi nilai 4, bobot 70% diberi nilai 3 → skor akhir `30×4/5 + 70×3/5 = 66.00`.
   - Simpan → skor akhir dihitung backend dan tersimpan di database.
4. **Kandidat melihat status**
   - Refresh halaman kandidat: status tetap ditampilkan sebagai **"Karya terkirim"** tanpa rubrik maupun skor.

Untuk berpindah akun di browser yang sama, panggil `POST /api/auth/logout` (atau hapus cookie `proofhire_token`). API juga menerima header `Authorization: Bearer <token>` untuk pengujian Postman/curl.

## Scripts

| Command | Fungsi |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `next typegen && tsc --noEmit` |
| `npm run db:generate` | Generate Prisma Client ke `src/generated/prisma` |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | Seed akun fiktif |

## Pembagian kerja

| Bagian | Fitur | Halaman | API | File milik |
|---|---|---|---|---|
| **1** | Akun & Akses | `src/app/(auth)/login`, `register` | `/api/auth/*` | `validators/auth.schema.ts` · `services/auth.service.ts` · `repositories/user.repo.ts` |
| **2** | Tantangan & Rubrik | `src/app/recruiter/challenges/new` | `POST/GET /api/challenges`, `GET /api/challenges/[id]` | `validators/challenge.schema.ts` · `services/challenge.service.ts` · `repositories/challenge.repo.ts` |
| **3** | Lamaran & Kiriman | `src/app/candidate/challenges` | `POST /api/challenges/[id]/apply`, `POST /api/applications/[id]/submissions` | `validators/submission.schema.ts` · `services/submission.service.ts` · `repositories/submission.repo.ts` |
| **4** | Penilaian & Skor | `src/app/recruiter/assessments` | `POST /api/submissions/[id]/assessments` | `validators/assessment.schema.ts` · `services/assessment.service.ts` · `repositories/assessment.repo.ts` |

**Shared / foundation — jangan diubah tanpa PR yang direview semua PIC:**

- `src/lib/errors.ts` — envelope respons + `AppError`
- `src/lib/jwt.ts` — sign/verify JWT (aman untuk proxy)
- `src/lib/auth.ts` — `requireAuth`, `requireRole`, `assertChallengeOwner`, cookie
- `src/lib/auth-routes.ts` — path beranda per role
- `src/lib/prisma.ts` — singleton Prisma 7
- `src/lib/api-client.ts` — wrapper `fetch` untuk Client Components
- `src/proxy.ts` — guard route (pengganti `middleware.ts` di Next 16)
- `prisma/schema.prisma`, `prisma/migrations/**`, `prisma/seed.ts`
- `package.json`, `.env.example`, `README.md`

## Struktur folder

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── _components/auth-error-alert.tsx
│   │   ├── _types.ts
│   │   ├── layout.tsx
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── candidate/challenges/
│   │   ├── _components/
│   │   ├── _lib/challenge-adapter.ts
│   │   └── page.tsx
│   ├── recruiter/
│   │   ├── assessments/page.tsx
│   │   └── challenges/new/
│   │       ├── components/
│   │       └── page.tsx
│   ├── api/                            # 9 endpoint + logout (lihat tabel)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── lib/{api-client,auth,auth-routes,errors,jwt,prisma}.ts
├── repositories/*.repo.ts
├── services/*.service.ts
├── validators/*.schema.ts
└── proxy.ts
prisma/
├── schema.prisma                       # 8 entitas
├── migrations/20261212131634_init/
└── seed.ts
```

## Kontrak API (ringkas)

| # | Method & Path | Akses | PIC |
|---|---|---|---|
| 1 | `POST /api/auth/register` | publik | 1 |
| 2 | `POST /api/auth/login` | publik | 1 |
| — | `POST /api/auth/logout` | publik | 1 |
| 3 | `GET /api/auth/me` | terautentikasi | 1 |
| 4 | `POST /api/challenges` | RECRUITER | 2 |
| 5 | `GET /api/challenges` | terautentikasi | 2 |
| 6 | `GET /api/challenges/[id]` | terautentikasi | 2 |
| 7 | `POST /api/challenges/[id]/apply` | CANDIDATE | 3 |
| 8 | `POST /api/applications/[id]/submissions` | CANDIDATE | 3 |
| 9 | `POST /api/submissions/[id]/assessments` | RECRUITER | 4 |

Semua respons memakai envelope di `src/lib/errors.ts`:

```json
{ "success": true, "message": "...", "data": {} }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```

## Aturan implementasi

1. **Route handler tipis**: parsing + validasi Zod + `requireAuth` + panggil service + petakan `AppError` lewat `errorResponse`.
2. **Service** memegang aturan bisnis. **Repository** hanya query Prisma. Jangan import `Request`/`Response` di service/repository.
3. **Jangan** membuat `new PrismaClient()` di luar `src/lib/prisma.ts`.
4. Auth: cookie `proofhire_token` (HttpOnly) untuk browser **dan** `Authorization: Bearer` untuk Postman/curl. API tetap otorisasi sendiri; `src/proxy.ts` hanya redirect UX.
5. **Next 16**: file guard bernama `src/proxy.ts` (bukan `middleware.ts`). `context.params` adalah `Promise` — `await context.params`.
6. **Cache Components aktif**: jangan pakai `export const dynamic = "force-dynamic"` di route handler (build akan gagal). Route handler yang membaca request/DB otomatis dinamis.
7. TypeScript strict, tanpa `any`. Kandidat tidak boleh menerima `criteria` atau skor.
8. Jangan commit `.env`, `src/generated/**`, atau `.next/**`.

## Git workflow

- Branch per bagian: `feat/auth-module`, `feat/challenge-rubric`, `feat/candidate-submission`, `feat/recruiter-assessment`.
- Dilarang push langsung ke `main`. Setiap orang minimal punya 1 PR yang direview anggota lain.
- Jika mengubah `prisma/schema.prisma`, sertakan migration baru dan tulis catatan di deskripsi PR agar anggota lain menjalankan `npm run db:migrate`.
- Jangan mengubah kontrak API/envelope tanpa kesepakatan tim.

## Status saat ini

- Semua fitur Milestone 1 sudah diimplementasikan: Akun & Akses, Tantangan & Rubrik, Lamaran & Kiriman Karya, Penilaian & Skor Berbobot.
- 9 endpoint API aktif; tidak ada stub `501 NOT_IMPLEMENTED` yang tersisa.
- Database: 1 migration awal (8 entitas), seed 2 akun fiktif.
- Pengecekan lokal: `npm run typecheck`, `npm run lint`, `npm run build`.
