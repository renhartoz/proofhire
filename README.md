# ProofHire — Milestone 1

Seleksi berbasis karya: recruiter menyusun tantangan + rubrik berbobot, kandidat mengirim karya, recruiter menilai dengan rubrik yang sama.

Dokumen acuan: [`docs/spec.md`](docs/spec.md) — salinan dari folder `.docs/` dengan catatan adaptasi Prisma 7 / Next 16. PRD dan guideline Milestone 1 dibagikan terpisah oleh tim. Kontrak API dan aturan bisnis di spec adalah sumber kebenaran.

## Stack

| Layer | Teknologi |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack, Cache Components) + Tailwind CSS 4 |
| Backend | Next.js Route Handlers (`src/app/api/**`) |
| Database | Supabase PostgreSQL |
| ORM | Prisma 7.10.1 + `@prisma/adapter-pg` |
| Auth | `bcryptjs` + `jose` (JWT HS256) |
| Validasi | `zod` 4 |

## Setup lokal

Prasyarat: Node.js >= 20.19 (disarankan 22/24/26), npm, dan akses ke project Supabase.

```bash
cp .env.example .env          # isi DATABASE_URL, DIRECT_URL, JWT_SECRET
npm install                   # postinstall otomatis menjalankan prisma generate
npm run db:migrate            # membuat / menerapkan migration
npm run db:seed               # akun fiktif untuk pengujian
npm run dev                   # http://localhost:3000
```

> **Penting:** Prisma CLI membaca `.env`, bukan `.env.local`. Keduanya di-ignore oleh Git; hanya `.env.example` yang di-commit.

### Connection string Supabase

- `DATABASE_URL` = **Transaction pooler** (port 6543), username `postgres.<project-ref>`, tambahkan `?pgbouncer=true&uselibpqcompat=true&sslmode=require`.
- `DIRECT_URL` = **Session pooler** (port 5432, untuk IPv4) atau **Direct connection**, tambahkan `?uselibpqcompat=true&sslmode=require`.

`sslmode=require` saja gagal di `node-postgres` (dianggap `verify-full`, sertifikat Supabase bukan CA publik). `uselibpqcompat=true` memakai semantik libpq: terenkripsi tanpa verifikasi CA.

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

## Pembagian kerja (jangan saling menimpa)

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
- `src/lib/prisma.ts` — singleton Prisma 7
- `src/lib/api-client.ts` — wrapper `fetch` untuk Client Components
- `src/components/page-placeholder.tsx`
- `src/proxy.ts` — guard route (pengganti `middleware.ts` di Next 16)
- `prisma/schema.prisma`, `prisma/migrations/**`, `prisma/seed.ts`
- `package.json`, `.env.example`, `README.md`

## Struktur folder

```text
docs/spec.md                            # salinan spec + catatan adaptasi Prisma 7/Next 16
src/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (auth)/register/page.tsx
│   ├── candidate/challenges/page.tsx
│   ├── recruiter/challenges/new/page.tsx
│   ├── recruiter/assessments/page.tsx
│   └── api/...                         # 9 endpoint (lihat tabel di bawah)
├── components/page-placeholder.tsx
├── lib/{errors,jwt,auth,prisma,api-client}.ts
├── validators/*.schema.ts
├── services/*.service.ts
└── repositories/*.repo.ts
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

## Akun seed

| Role | Email | Password |
|---|---|---|
| RECRUITER | `recruiter@proofhire.test` | `Recruiter123!` |
| CANDIDATE | `candidate@proofhire.test` | `Candidate123!` |

## Git workflow

- Branch per bagian: `feat/auth-module`, `feat/challenge-rubric`, `feat/candidate-submission`, `feat/recruiter-assessment`.
- Dilarang push langsung ke `main`. Setiap orang minimal punya 1 PR yang direview anggota lain.
- Jika mengubah `prisma/schema.prisma`, sertakan migration baru dan tulis catatan di deskripsi PR agar anggota lain menjalankan `npm run db:migrate`.
- Jangan mengubah kontrak API/envelope tanpa kesepakatan tim.

## Status saat ini

- Fondasi: Next 16, Prisma 7 + migration awal 8 entitas, Supabase terhubung, seed siap.
- Skeleton halaman dan 9 route handler mengembalikan `501 NOT_IMPLEMENTED`.
- Setiap PIC mengganti stub di file miliknya; jangan menyentuh file bagian lain.
