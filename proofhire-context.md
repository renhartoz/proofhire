This file is a merged representation of a subset of the codebase, containing files not matching ignore patterns, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching these patterns are excluded: package-lock.json
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
docs/
  spec.md
prisma/
  migrations/
    20261212131634_init/
      migration.sql
    migration_lock.toml
  schema.prisma
  seed.ts
src/
  app/
    (auth)/
      login/
        page.tsx
      register/
        page.tsx
    api/
      applications/
        [id]/
          submissions/
            route.ts
      auth/
        login/
          route.ts
        logout/
          route.ts
        me/
          route.ts
        register/
          route.ts
      challenges/
        [id]/
          apply/
            route.ts
          route.ts
        route.ts
      submissions/
        [id]/
          assessments/
            route.ts
    candidate/
      challenges/
        page.tsx
    recruiter/
      assessments/
        page.tsx
      challenges/
        new/
          page.tsx
    globals.css
    layout.tsx
    page.tsx
  components/
    page-placeholder.tsx
  lib/
    api-client.ts
    auth.ts
    errors.ts
    jwt.ts
    prisma.ts
  repositories/
    assessment.repo.ts
    challenge.repo.ts
    submission.repo.ts
    user.repo.ts
  services/
    assessment.service.ts
    auth.service.ts
    challenge.service.ts
    submission.service.ts
  validators/
    assessment.schema.ts
    auth.schema.ts
    challenge.schema.ts
    submission.schema.ts
  proxy.ts
.env.example
.gitignore
AGENTS.md
eslint.config.mjs
next.config.ts
package.json
prisma.config.ts
README.md
tsconfig.json
````

# Files

## File: docs/spec.md
````markdown
> **Catatan implementasi repo ini:** proyek memakai **Prisma 7** dan **Next.js 16**. Detail schema/generator/URL di bawah sudah diadaptasi (lihat `prisma/schema.prisma`), dan `src/middleware.ts` menjadi `src/proxy.ts`. Kontrak API, aturan bisnis, dan acceptance criteria tetap berlaku.

# Technical Specification — ProofHire (Milestone 1)

**Proyek:** ProofHire — Seleksi Berbasis Karya  
**Program:** Path Project Software Engineering, Academya Arkavidia 11.0  
**Tenggat Pengumpulan:** Jumat, 18 Desember 2026, pukul 23.59 WIB *(mengacu pada SE Guideline Milestone 1)*  
**Fokus Utama Dokumen:** Fondasi proyek (PR #0), skema database 8 entitas, spesifikasi mendalam **Bagian 1 (Auth & Akses)**, serta kontrak sinkronisasi untuk Bagian 2–4.

## 1. Ringkasan Sistem dan Batas Ruang Lingkup

ProofHire menyelesaikan masalah rekrutmen *entry level* yang masih terpaku pada CV dan penilaian tugas manual yang tidak seragam. Pada **Milestone 1**, tim membangun **satu siklus seleksi penuh secara lokal** dengan dua peran (**Recruiter** dan **Kandidat**) dan **satu tahap seleksi** yang datanya konsisten dari antarmuka, respons API, hingga PostgreSQL.

### Cakupan Milestone 1 (In-Scope)
- **Fitur 1 — Akun & Akses:** Registrasi (pilihan peran permanen `CANDIDATE` atau `RECRUITER`), login mandiri (`bcrypt` + `JWT`), profil sendiri (`/me`), proteksi akses bagi pengguna yang belum login, dan pemisahan aksi antarperan.
- **Fitur 2 — Tantangan & Rubrik Berbobot:** Recruiter membuat tantangan (judul, posisi yang dituju, deskripsi, instruksi tugas tahap 1) beserta rubrik kriteria berbobot dalam persen dengan total wajib tepat **100%**.
- **Fitur 3 — Lamaran & Kiriman Karya:** Kandidat melihat daftar dan detail tantangan (tanpa rubrik/skor), melamar maksimal **1 kali** per tantangan, mengirim tautan repository dan ringkasan singkat, serta melihat konfirmasi pengiriman.
- **Fitur 4 — Penilaian & Skor Berbobot:** Recruiter pemilik tantangan meninjau kiriman, memberi nilai **1 sampai 5** per kriteria, dan backend menghitung skor akhir pada skala **0 sampai 100**.

### Di Luar Cakupan (Out-of-Scope)
- Perpindahan kandidat ke tahap berikutnya *(struktur database tetap disiapkan multi-tahap untuk Milestone 2)*.
- Mengubah atau menghapus tantangan setelah disimpan.
- Unggah berkas (*file upload*), reset password, verifikasi email, notifikasi, pencarian, dan penyaringan daftar.
- Fitur bawaan Supabase Auth, Row Level Security (RLS), dan PostgREST bawaan.
- Automated testing dan deployment publik.

## 2. Arsitektur, Tech Stack, dan Konvensi Repository (PR #0)

### Tech Stack Wajib
- **Framework:** Next.js (App Router) + Next.js API Routes (REST) dengan TypeScript (*strict mode*, tanpa `any`).
- **Database & ORM:** Supabase PostgreSQL (murni sebagai penyimpanan persisten) + Prisma ORM untuk *migration* dan akses data.
- **Autentikasi & Validasi:** `bcryptjs` (hash password), `jose` atau `jsonwebtoken` (JWT), dan `zod` (validasi skema payload).

### Pemisahan Lapisan (Separation of Concerns)
Seluruh endpoint backend wajib memisahkan tiga tanggung jawab agar *route handler* bersih dan mudah ditelusuri:
1. **Route Handler (`src/app/api/**/route.ts`):** Parsing request, validasi skema input (Zod), pemanggilan middleware autentikasi, pemetaan hasil/error ke HTTP status code.
2. **Service Layer (`src/services/*.service.ts`):** Seluruh aturan bisnis (cek duplikasi email, verifikasi password, validasi total bobot = 100%, cek keunikan lamaran, cek kepemilikan tantangan, perhitungan skor berbobot, dan transaksi status).
3. **Repository Layer (`src/repositories/*.repo.ts`):** Operasi query Prisma ke PostgreSQL tanpa mencampurkan logika HTTP atau aturan bisnis.

### Struktur Folder Terisolasi per Fitur
```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx               # Bagian 1
│   │   └── register/page.tsx            # Bagian 1
│   ├── candidate/
│   │   └── challenges/page.tsx          # Bagian 3 (Layar 1 Figma)
│   ├── recruiter/
│   │   ├── challenges/new/page.tsx      # Bagian 2 (Layar 2 Figma)
│   │   └── assessments/page.tsx         # Bagian 4 (Layar 3 Figma)
│   └── api/
│       ├── auth/
│       │   ├── register/route.ts        # API #1 (Bagian 1)
│       │   ├── login/route.ts           # API #2 (Bagian 1)
│       │   ├── logout/route.ts          # Helper cookie (Bagian 1)
│       │   └── me/route.ts              # API #3 (Bagian 1)
│       ├── challenges/
│       │   ├── route.ts                 # API #4 & #5 (Bagian 2)
│       │   └── [id]/
│       │       ├── route.ts             # API #6 (Bagian 2)
│       │       └── apply/route.ts       # API #7 (Bagian 3)
│       ├── applications/
│       │   └── [id]/submissions/route.ts # API #8 (Bagian 3)
│       └── submissions/
│           └── [id]/assessments/route.ts # API #9 (Bagian 4)
├── lib/
│   ├── prisma.ts                        # Singleton PrismaClient (PR #0)
│   ├── auth.ts                          # Hash, JWT sign/verify, requireAuth/Role (Bagian 1)
│   ├── errors.ts                        # AppError & format respons standar (PR #0)
│   └── api-client.ts                    # Wrapper fetch frontend (PR #0)
├── validators/
│   ├── auth.schema.ts                   # Bagian 1
│   ├── challenge.schema.ts              # Bagian 2
│   ├── submission.schema.ts             # Bagian 3
│   └── assessment.schema.ts             # Bagian 4
├── services/
│   ├── auth.service.ts                  # Bagian 1
│   ├── challenge.service.ts             # Bagian 2
│   ├── submission.service.ts            # Bagian 3
│   └── assessment.service.ts            # Bagian 4
└── repositories/
    ├── user.repo.ts                     # Bagian 1
    ├── challenge.repo.ts                # Bagian 2
    ├── submission.repo.ts               # Bagian 3
    └── assessment.repo.ts               # Bagian 4
prisma/
├── schema.prisma                        # 8 entitas terkunci (PR #0)
├── migrations/                          # Migration reproducible
└── seed.ts                              # Akun & data fiktif pengujian lokal
```

### Konfigurasi Environment (`.env.example`)
Pastikan `.env` dan `.env.local` terdaftar di `.gitignore`, sementara `.env.example` disimpan di repository tanpa nilai rahasia:

```env
# Supabase PostgreSQL connection string
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"

# JWT signing secret (minimal 32 karakter acak pada environment lokal)
JWT_SECRET="replace-with-strong-random-secret"
JWT_EXPIRES_IN="7d"

# Opsional: konfigurasi cookie
NODE_ENV="development"
```

### Standar Format Respons API (Wajib Semua Bagian)
Seluruh endpoint menggunakan amplop JSON yang seragam agar frontend dapat menangani state `loading`, `error`, dan `success` secara konsisten.

**Respons Berhasil (`200 OK` / `201 Created`):**
```json
{
  "success": true,
  "message": "Pesan ringkas hasil tindakan",
  "data": {}
}
```

**Respons Gagal (`400` / `401` / `403` / `404` / `409` / `500`):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Pesan yang dapat ditindaklanjuti pengguna",
    "details": [
      { "field": "email", "message": "Format email tidak valid" }
    ]
  }
}
```

| HTTP Status | Kode Error Standar | Kapan Digunakan |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Input tidak valid, total bobot != 100%, nilai kriteria di luar 1–5 |
| `401` | `UNAUTHORIZED` | Tidak ada token, token kadaluarsa/tidak valid, kredensial login salah |
| `403` | `FORBIDDEN` | Peran tidak sesuai (Kandidat akses endpoint Recruiter) atau bukan pemilik tantangan |
| `404` | `NOT_FOUND` | Tantangan, lamaran, atau kiriman tidak ditemukan |
| `409` | `CONFLICT` | Email sudah terdaftar, lamaran ganda, kiriman ganda, atau karya sudah dinilai |
| `500` | `INTERNAL_ERROR` | Kesalahan server/database tak terduga (jangan bocorkan stack trace ke klien) |

## 3. Skema Database Lengkap (8 Entitas — PR #0)

Skema berikut telah diselaraskan penuh dengan **SE Guideline Milestone 1** dan **SE PRD ProofHire Milestone 1** (termasuk kolom `position` pada `challenges` dan `instructions` pada `stages`).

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

enum ApplicationStatus {
  APPLIED
  SUBMITTED
  ASSESSED
}

// === BAGIAN 1: AUTH & AKSES ===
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

  @@map("users")
}

// === BAGIAN 2: TANTANGAN & RUBRIK ===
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
  id           String   @id @default(uuid())
  challengeId  String   @map("challenge_id")
  name         String   @default("Tahap 1")
  instructions String
  order        Int      @default(1)
  createdAt    DateTime @default(now()) @map("created_at")

  challenge   Challenge    @relation(fields: [challengeId], references: [id], onDelete: Cascade)
  criteria    Criterion[]
  submissions Submission[]

  @@unique([challengeId, order])
  @@map("stages")
}

model Criterion {
  id          String  @id @default(uuid())
  stageId     String  @map("stage_id")
  name        String
  description String?
  weight      Int     // Persentase 1-100; total per stageId wajib 100
  maxScore    Int     @default(5) @map("max_score")

  stage            Stage             @relation(fields: [stageId], references: [id], onDelete: Cascade)
  assessmentScores AssessmentScore[]

  @@index([stageId])
  @@map("criteria")
}

// === BAGIAN 3: LAMARAN & KIRIMAN KARYA ===
model Application {
  id          String            @id @default(uuid())
  challengeId String            @map("challenge_id")
  candidateId String            @map("candidate_id")
  status      ApplicationStatus @default(APPLIED)
  createdAt   DateTime          @default(now()) @map("created_at")
  updatedAt   DateTime          @updatedAt @map("updated_at")

  challenge   Challenge    @relation(fields: [challengeId], references: [id], onDelete: Cascade)
  candidate   User         @relation("CandidateApplications", fields: [candidateId], references: [id], onDelete: Cascade)
  submissions Submission[]

  @@unique([challengeId, candidateId])
  @@index([candidateId])
  @@map("applications")
}

model Submission {
  id            String   @id @default(uuid())
  applicationId String   @map("application_id")
  stageId       String   @map("stage_id")
  repositoryUrl String   @map("repository_url")
  summary       String
  submittedAt   DateTime @default(now()) @map("submitted_at")

  application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  stage       Stage       @relation(fields: [stageId], references: [id], onDelete: Cascade)
  assessment  Assessment?

  @@unique([applicationId, stageId])
  @@index([stageId])
  @@map("submissions")
}

// === BAGIAN 4: PENILAIAN & SKOR ===
model Assessment {
  id           String   @id @default(uuid())
  submissionId String   @unique @map("submission_id")
  recruiterId  String   @map("recruiter_id")
  totalScore   Decimal  @map("total_score") @db.Decimal(5, 2)
  notes        String?
  assessedAt   DateTime @default(now()) @map("assessed_at")

  submission Submission        @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  recruiter  User              @relation("RecruiterAssessments", fields: [recruiterId], references: [id], onDelete: Cascade)
  scores     AssessmentScore[]

  @@index([recruiterId])
  @@map("assessments")
}

model AssessmentScore {
  id           String @id @default(uuid())
  assessmentId String @map("assessment_id")
  criterionId  String @map("criterion_id")
  score        Int    // Wajib 1..5 (divalidasi di backend)

  assessment Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  criterion  Criterion  @relation(fields: [criterionId], references: [id], onDelete: Restrict)

  @@unique([assessmentId, criterionId])
  @@map("assessment_scores")
}
```

### Aturan Transaksi Status
- Saat kandidat mengirim karya (API #8), jalankan `prisma.$transaction` untuk membuat record di `submissions` sekaligus memperbarui `applications.status = SUBMITTED`.
- Saat recruiter menyimpan penilaian (API #9), jalankan `prisma.$transaction` untuk membuat `assessments` + `assessment_scores` sekaligus memperbarui `applications.status = ASSESSED`.

## 4. Spesifikasi Mendalam Bagian 1: Auth, Profil, dan Keamanan (PIC Kamu)

Bagian ini menjadi tanggung jawab penuhmu, dibagi menjadi **PR #0 (Fondasi & Skema)** dan **PR #1 (Modul Auth & Proteksi Akses)** agar anggota Bagian 2, 3, dan 4 bisa langsung membangun fitur di atas pondasi yang stabil.

### 4.1. Aturan Bisnis & Acceptance Criteria (PRD Fitur 1)
1. Pengguna memilih peran (`CANDIDATE` atau `RECRUITER`) saat mendaftar, dan **peran tersebut tidak dapat diubah** setelah akun dibuat (tidak ada endpoint update role).
2. **Satu email hanya dapat dipakai untuk satu akun** (normalisasi email ke *lowercase* + *trim* sebelum cek/simpan, ditolak dengan `409 Conflict` jika sudah ada).
3. Password disimpan hanya dalam bentuk hash `bcrypt` (*salt rounds* `10` atau `12`), tidak pernah disimpan atau dicatat dalam bentuk *plain text*, dan **`passwordHash` tidak pernah dikembalikan di API response mana pun**.
4. Pengguna yang belum login **tidak dapat mengakses fitur apa pun** selain halaman/endpoint daftar (`/register`, `POST /api/auth/register`) dan masuk (`/login`, `POST /api/auth/login`).
5. **Recruiter tidak dapat menjalankan aksi kandidat, dan sebaliknya** (`403 Forbidden`).

### 4.2. Strategi Token JWT (Dual-Support untuk Browser & Pengujian API)
Untuk menyeimbangkan keamanan browser dan kemudahan mengambil bukti pengujian API (Postman / Thunder Client / curl):
- **Saat login/register berhasil:** Backend menerbitkan JWT bertanda tangan HS256 dengan payload minimal:
  ```typescript
  export interface JwtPayload {
    sub: string;               // user.id (UUID)
    email: string;
    role: "CANDIDATE" | "RECRUITER";
    iat?: number;
    exp?: number;
  }
  ```
- **Penyimpanan & Pengiriman:** Set cookie `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (saat `NODE_ENV=production`) bernama `proofhire_token`, **dan** kembalikan token secara opsional di body respons (atau dukung pembacaan dari cookie terlebih dahulu, lalu fallback ke header `Authorization: Bearer <token>`).
- **Keuntungan:** Browser Next.js otomatis mengirim cookie secara aman tanpa simpan token di `localStorage`, sementara pengujian endpoint lewat Postman/Thunder Client tetap sangat mudah memakai header `Bearer`.

### 4.3. Kontrak Detail API 1–3

#### API #1 — Registrasi
- **Endpoint:** `POST /api/auth/register`
- **Akses:** Publik (belum login)
- **Request Body:**
  ```json
  {
    "name": "Budi Santoso",
    "email": "budi@example.com",
    "password": "Password123!",
    "role": "CANDIDATE"
  }
  ```
- **Validasi Zod (`auth.schema.ts`):**
  - `name`: string, trim, minimal 2 karakter, maksimal 100 karakter.
  - `email`: string, trim, lowercase, format email valid.
  - `password`: string, minimal 8 karakter, maksimal 72 karakter *(batas efektif bcrypt)*.
  - `role`: enum ketat `"CANDIDATE" | "RECRUITER"`.
- **Alur Service (`auth.service.ts`):**
  1. Normalisasi `email = input.email.trim().toLowerCase()`.
  2. Cek keberadaan email via `userRepo.findByEmail(email)`. Jika ada, lempar `AppError(409, "CONFLICT", "Email sudah terdaftar")`.
  3. Hash password dengan `bcrypt.hash(input.password, 10)`.
  4. Simpan user baru via `userRepo.create(...)`.
  5. Buat JWT (`signToken`) dan kembalikan DTO user aman (`id`, `name`, `email`, `role`, `createdAt`).
- **Response `201 Created`:**
  ```json
  {
    "success": true,
    "message": "Registrasi berhasil",
    "data": {
      "user": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Budi Santoso",
        "email": "budi@example.com",
        "role": "CANDIDATE",
        "createdAt": "2026-12-12T10:30:00.000Z"
      }
    }
  }
  ```
- **Kemungkinan Error:** `400 VALIDATION_ERROR` (field kosong/role invalid/password < 8 karakter), `409 CONFLICT` (email sudah dipakai).

#### API #2 — Login
- **Endpoint:** `POST /api/auth/login`
- **Akses:** Publik (belum login)
- **Request Body:**
  ```json
  {
    "email": "budi@example.com",
    "password": "Password123!"
  }
  ```
- **Alur Service (`auth.service.ts`):**
  1. Normalisasi email ke lowercase + trim.
  2. Cari user via `userRepo.findByEmail(email)`.
  3. Jika user tidak ditemukan atau `await bcrypt.compare(password, user.passwordHash)` bernilai `false`, lempar pesan **generik** `AppError(401, "UNAUTHORIZED", "Email atau password salah")` *(mencegah account enumeration)*.
  4. Terbitkan JWT, pasang `HttpOnly` cookie, dan kembalikan DTO user aman (tanpa `passwordHash`).
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Login berhasil",
    "data": {
      "user": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Budi Santoso",
        "email": "budi@example.com",
        "role": "CANDIDATE"
      }
    }
  }
  ```
- **Kemungkinan Error:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

#### API #3 — Profil Sendiri
- **Endpoint:** `GET /api/auth/me`
- **Akses:** Terautentikasi (`CANDIDATE` atau `RECRUITER`)
- **Alur Handler & Service:**
  1. Ekstrak token dari cookie `proofhire_token` atau header `Authorization: Bearer`.
  2. Verifikasi JWT. Jika tidak ada/invalid/expired → `401 UNAUTHORIZED`.
  3. Ambil data user terbaru dari DB via `userRepo.findById(payload.sub)` (memastikan akun masih ada di DB).
  4. Kembalikan DTO user aman (`id`, `name`, `email`, `role`, `createdAt`).
- **Response `200 OK`:**
  ```json
  {
    "success": true,
    "message": "Profil pengguna berhasil diambil",
    "data": {
      "user": {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Budi Santoso",
        "email": "budi@example.com",
        "role": "CANDIDATE",
        "createdAt": "2026-12-12T10:30:00.000Z"
      }
    }
  }
  ```
- **Kemungkinan Error:** `401 UNAUTHORIZED`.

#### Endpoint Pendukung — Logout
- **Endpoint:** `POST /api/auth/logout`
- **Akses:** Publik / Terautentikasi
- **Perilaku:** Menghapus cookie `proofhire_token` (`Max-Age=0`) dan mengembalikan `200 OK` agar pengujian pindah akun (Recruiter ↔ Kandidat) saat demo lokal berjalan mulus.

### 4.4. Kontrak Helper Otorisasi Bersama (`src/lib/auth.ts`)
Helper berikut kamu sediakan di PR #0/#1 agar Bagian 2, 3, dan 4 tidak menulis ulang logika keamanan secara terpisah:

```typescript
export interface AuthUser {
  id: string;
  email: string;
  role: "CANDIDATE" | "RECRUITER";
}

// 1. Memastikan request membawa JWT valid; lempar 401 jika tidak
export async function requireAuth(req: Request): Promise<AuthUser>;

// 2. Memastikan user memiliki peran yang diizinkan; lempar 403 jika tidak cocok
export function requireRole(user: AuthUser, allowedRole: "CANDIDATE" | "RECRUITER"): void;

// 3. Memastikan recruiter adalah pemilik tantangan; lempar 404 jika tidak ada, 403 jika bukan pemilik
export async function assertChallengeOwner(challengeId: string, recruiterId: string): Promise<void>;
```

### 4.5. Spesifikasi UI Halaman Auth (`/register` dan `/login`)
Sesuai PRD Bab 4, tampilan daftar dan masuk dibebaskan dari Figma, tetapi tetap harus selaras dengan gaya visual layar utama dan aturan perilaku layar di Guideline Bab 4.5.2:
- **Halaman `/register`:**
  - Input: Nama Lengkap, Email, Password, dan pemilih peran eksplisit (**Kandidat** / **Recruiter**) dengan keterangan singkat bahwa peran tidak dapat diubah setelah mendaftar.
  - State: `loading` (tombol submit disabled + indikator memuat), `error` (tampilkan pesan spesifik dari API tanpa menghapus isian nama/email/role yang sudah diisi), `success` (notifikasi berhasil lalu redirect otomatis sesuai role: `/candidate/challenges` untuk Kandidat, `/recruiter/challenges/new` atau dashboard recruiter untuk Recruiter).
- **Halaman `/login`:**
  - Input: Email dan Password.
  - State: `loading`, `error` (pesan "Email atau password salah" tanpa mengosongkan email), `success` (redirect sesuai role dari respons API).
- **Proteksi Route (`src/middleware.ts`):**
  - Pengguna tanpa cookie token yang membuka `/candidate/*` atau `/recruiter/*` otomatis diarahkan ke `/login`.
  - Kandidat yang mencoba membuka `/recruiter/*` diarahkan ke `/candidate/challenges` (dan sebaliknya), sementara proteksi otoritatif tetap ditegakkan di setiap API route.

### 4.6. Data Seed & Akun Fiktif (`prisma/seed.ts`)
Sediakan perintah `npx prisma db seed` (dan dokumentasikan di `README.md`) yang membuat minimal dua akun fiktif idempoten (`upsert`) agar peninjau atau rekan tim dapat langsung menguji satu siklus penuh:
- **Recruiter fiktif:** `recruiter@proofhire.test` / `Recruiter123!` (`role: RECRUITER`)
- **Kandidat fiktif:** `candidate@proofhire.test` / `Candidate123!` (`role: CANDIDATE`)

### 4.7. Checklist Pengujian Lokal Bagian 1 (Wajib Lulus Sebelum Merge)

| No | Skenario Uji | Input / Kondisi | Ekspektasi Respons & DB |
| :--- | :--- | :--- | :--- |
| 1 | Registrasi Kandidat valid | Email baru, password >= 8, `CANDIDATE` | `201`, row masuk di `users` dengan `password_hash` ter-hash (`$2b$...`), respons tanpa `passwordHash` |
| 2 | Registrasi Recruiter valid | Email baru, password >= 8, `RECRUITER` | `201`, row masuk di `users` dengan `role = RECRUITER` |
| 3 | Registrasi email duplikat | Email sama (beda huruf kapital) | `409 CONFLICT`, tidak ada baris baru di DB, input form tidak hilang |
| 4 | Login valid | Email & password sesuai | `200`, cookie `HttpOnly` terpasang, redirect sesuai role |
| 5 | Login password salah | Email valid, password salah | `401 UNAUTHORIZED`, pesan generik, tidak ada token terbit |
| 6 | Cek `/api/auth/me` tanpa token | Tanpa cookie & tanpa header `Bearer` | `401 UNAUTHORIZED` |
| 7 | Cek `/api/auth/me` dengan token | Cookie / header valid | `200`, mengembalikan `id`, `name`, `email`, `role` tanpa `passwordHash` |
| 8 | Akses halaman terproteksi tanpa login | Buka `/candidate/challenges` di incognito | Redirect ke `/login` |
| 9 | Akses lintas peran | Token `CANDIDATE` memanggil endpoint `RECRUITER` | `403 FORBIDDEN` |

## 5. Kontrak Sinkronisasi untuk Bagian 2, 3, dan 4

Tabel berikut menyatukan kontrak API #4–#9 agar seluruh tim memiliki patokan seragam saat mengembangkan fitur masing-masing secara paralel.

| No | Fungsi API | Method & Path | Aktor | Aturan Bisnis & Validasi Wajib |
| :--- | :--- | :--- | :--- | :--- |
| 4 | Buat tantangan | `POST /api/challenges` | `RECRUITER` | Simpan `challenge` (`title`, `position`, `description`), `stage` (`order: 1`, `instructions`), dan `criteria[]` dalam 1 transaksi. Tolak `400` jika `SUM(weight) !== 100` atau kriteria kosong. |
| 5 | Daftar tantangan | `GET /api/challenges` | Terautentikasi | Jika `RECRUITER`: hanya tampilkan tantangan miliknya (`recruiterId = user.id`). Jika `CANDIDATE`: tampilkan tantangan tersedia + status lamaran miliknya, **tanpa `criteria` dan tanpa skor**. |
| 6 | Detail tantangan | `GET /api/challenges/[id]` | Terautentikasi | Jika `RECRUITER`: cek `assertChallengeOwner`, sertakan `stages`, `criteria`, dan daftar kiriman. Jika `CANDIDATE`: tampilkan detail tantangan & instruksi tahap 1, **sembunyikan `criteria` dan skor**. |
| 7 | Lamar tantangan | `POST /api/challenges/[id]/apply` | `CANDIDATE` | Cek tantangan ada (`404`). Buat row di `applications` (`status: APPLIED`). Jika melanggar unique `(challengeId, candidateId)` → `409 CONFLICT`. |
| 8 | Kirim karya | `POST /api/applications/[id]/submissions` | `CANDIDATE` | Verifikasi lamaran milik kandidat tersebut (`403`). Validasi `repositoryUrl` (format URL valid) dan `summary`. Simpan `submissions` + update `applications.status = SUBMITTED` dalam 1 transaksi. Tolak `409` jika sudah pernah mengirim pada tahap yang sama. |
| 9 | Nilai karya | `POST /api/submissions/[id]/assessments` | `RECRUITER` | Verifikasi recruiter adalah pemilik tantangan dari kiriman tersebut (`403`). Validasi setiap kriteria tahap 1 terisi dengan nilai bulat `1..5`. Hitung skor berbobot di backend, simpan `assessments` + `assessment_scores` + update `applications.status = ASSESSED` dalam 1 transaksi. |

### Rumus Skor Berbobot (Bagian 4)
Setiap kriteria $i$ memiliki bobot persen $w_i$ ($\sum w_i = 100$) dan nilai bulat $s_i \in \{1, 2, 3, 4, 5\}$:

$$\text{total\_score} = \text{round}\left(\sum_{i=1}^{n} w_i \times \frac{s_i}{5},\ 2\right)$$

**Verifikasi dengan contoh Guideline Bab 4.5.1:** kriteria berbobot `30%` (nilai `4`) dan `70%` (nilai `3`) menghasilkan $30 \times \frac{4}{5} + 70 \times \frac{3}{5} = 24 + 42 = 66.00$. Nilai disimpan sebagai `Decimal(5, 2)` di PostgreSQL dan dikirim seragam pada API response serta tampilan recruiter.

## 6. Perencanaan Teknis Kerangka 3P dan Asumsi PRD

### Contoh Pemetaan 3P (Siap Dimasukkan ke Dokumen Teknis)

| Perubahan / Kebutuhan PRD | Lapisan | Task Konkret | Dependensi & Hasil |
| :--- | :--- | :--- | :--- |
| Akun unik dengan peran permanen (Fitur 1) | Database | Definisikan tabel `users` (`email @unique`, `role` enum, `password_hash`) pada migration awal | Skema 8 entitas disepakati; migration berhasil dijalankan di Supabase Postgres lokal |
| Autentikasi & proteksi peran (Fitur 1) | Backend | Bangun `POST /api/auth/register`, `/login`, `GET /api/auth/me` dengan `bcrypt`, `JWT`, dan helper `requireAuth`/`requireRole` | Tabel `users` tersedia; token valid terbit, duplikat email ditolak `409`, lintas peran ditolak `403` |
| Antarmuka daftar, masuk, & guard route (Fitur 1) | Frontend | Bangun `/register`, `/login`, `src/middleware.ts` dengan state `loading`, `error`, dan redirect berbasis peran | Kontrak API #1–#3 tersedia; user belum login diarahkan ke `/login`, input valid tetap terjaga saat gagal |
| Validasi total bobot rubrik 100% (Fitur 2) | Backend | Terapkan validasi `SUM(weight) === 100` dan transaksi simpan tantangan + tahap 1 + kriteria | Tabel `challenges`, `stages`, `criteria` tersedia; bobot tidak sah ditolak `400` tanpa data parsial |
| Pencegahan lamaran ganda (Fitur 3) | Database & Backend | Terapkan unique constraint `(challenge_id, candidate_id)` dan tangkap error duplikat sebagai `409` | Tabel `applications` tersedia; lamaran kedua pada tantangan sama selalu ditolak konsisten |
| Penilaian berbobot & hak akses (Fitur 4) | Backend & Frontend | Validasi kepemilikan recruiter, hitung skor skala `1–5` ke `0–100`, sembunyikan rubrik/skor dari kandidat | Tabel `assessments` & `assessment_scores` tersedia; skor UI identik dengan perhitungan manual dan DB |

### Asumsi PRD Terdokumentasi (Minimal 2 Wajib — 5 Disediakan)
1. **Penyimpanan sesi JWT:** Token disimpan pada `HttpOnly` cookie untuk akses browser Next.js dan juga dapat dibaca dari header `Authorization: Bearer` agar memudahkan verifikasi API lokal.
2. **Pembulatan skor akhir:** Hasil perhitungan skor berbobot dibulatkan ke **2 angka desimal** (`Decimal(5, 2)`), karena PRD menetapkan skala `0–100` namun belum menetapkan aturan pembulatan bilangan desimal.
3. **Sifat penilaian di Milestone 1:** Setiap kiriman hanya dinilai satu kali (`submission_id @unique` pada `assessments`) dan bersifat *immutable* di Milestone 1 agar jejak skor konsisten.
4. **Status lamaran (`ApplicationStatus`):** Menggunakan tiga status (`APPLIED`, `SUBMITTED`, `ASSESSED`); di layar kandidat, status `ASSESSED` tetap ditampilkan sebagai konfirmasi *"Karya terkirim"* agar tidak menyiratkan hasil penilaian maupun membocorkan skor.
5. **Identitas minimal pengguna:** Karena PRD tidak memerinci kolom profil tambahan (seperti nama perusahaan), tabel `users` menyimpan `name`, `email`, `password_hash`, dan `role` untuk menjaga skema ringkas.

## 7. Alur Kerja Git dan Checklist Deliverables

### Alur Branch & Pull Request
1. **PR #0 (`feat/foundation-schema` — PIC Bagian 1):** Setup Next.js, Prisma, skema 8 entitas, migration awal, `seed.ts`, `.env.example`, `.gitignore`, `lib/errors.ts`, `lib/auth.ts`. Direview minimal 1 anggota lalu di-merge ke `main`.
2. **PR Fitur Paralel:**
   - `feat/auth-module` (Bagian 1) — direview PIC Bagian 2.
   - `feat/challenge-rubric` (Bagian 2) — direview PIC Bagian 1.
   - `feat/candidate-submission` (Bagian 3) — direview PIC Bagian 4.
   - `feat/recruiter-assessment` (Bagian 4) — direview PIC Bagian 3.
3. **Aturan wajib:** Dilarang push langsung ke `main`. Setiap anggota wajib memiliki minimal **1 Pull Request yang ditinjau anggota lain** dengan deskripsi perubahan dan catatan hasil review (termasuk peringatan jika ada perubahan migration atau API contract).

### Checklist Pengumpulan Akhir (Jumat, 18 Desember 2026, 23.59 WIB)
- **PDF Dokumen Teknis:** Menggabungkan Perencanaan 3P (+ asumsi PRD), API Contract 9 fungsi, dan ERD 8 entitas dalam satu berkas PDF yang tautannya dapat diakses peninjau.
- **GitHub Code Repository:** Berisi source code FE/BE, folder `prisma/migrations`, `.env.example`, `README.md` (langkah setup lokal, perintah migration, dan akun fiktif), serta riwayat PR ter-review.
- **PDF Deck Dokumentasi:** Ekspor ke format nama **`SE_M1_[NamaKelompok]_Deck.pdf`** mencakup seluruh urutan Bab 5.3 Guideline (Problem Statement, 3P, Arsitektur, API Contract, ERD, Bukti Implementasi & Uji Lokal, Repo & Kontribusi, Lampiran & Referensi), lalu uji setiap tautan sebelum unggah ke website Arkavidia.
````

## File: prisma/migrations/20261212131634_init/migration.sql
````sql
-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CANDIDATE', 'RECRUITER');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('APPLIED', 'SUBMITTED', 'ASSESSED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenges" (
    "id" TEXT NOT NULL,
    "recruiter_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stages" (
    "id" TEXT NOT NULL,
    "challenge_id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Tahap 1',
    "instructions" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "criteria" (
    "id" TEXT NOT NULL,
    "stage_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "weight" INTEGER NOT NULL,
    "max_score" INTEGER NOT NULL DEFAULT 5,

    CONSTRAINT "criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "challenge_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submissions" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "stage_id" TEXT NOT NULL,
    "repository_url" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessments" (
    "id" TEXT NOT NULL,
    "submission_id" TEXT NOT NULL,
    "recruiter_id" TEXT NOT NULL,
    "total_score" DECIMAL(5,2) NOT NULL,
    "notes" TEXT,
    "assessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_scores" (
    "id" TEXT NOT NULL,
    "assessment_id" TEXT NOT NULL,
    "criterion_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "assessment_scores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "challenges_recruiter_id_idx" ON "challenges"("recruiter_id");

-- CreateIndex
CREATE UNIQUE INDEX "stages_challenge_id_order_key" ON "stages"("challenge_id", "order");

-- CreateIndex
CREATE INDEX "criteria_stage_id_idx" ON "criteria"("stage_id");

-- CreateIndex
CREATE INDEX "applications_candidate_id_idx" ON "applications"("candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "applications_challenge_id_candidate_id_key" ON "applications"("challenge_id", "candidate_id");

-- CreateIndex
CREATE INDEX "submissions_stage_id_idx" ON "submissions"("stage_id");

-- CreateIndex
CREATE UNIQUE INDEX "submissions_application_id_stage_id_key" ON "submissions"("application_id", "stage_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessments_submission_id_key" ON "assessments"("submission_id");

-- CreateIndex
CREATE INDEX "assessments_recruiter_id_idx" ON "assessments"("recruiter_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_scores_assessment_id_criterion_id_key" ON "assessment_scores"("assessment_id", "criterion_id");

-- AddForeignKey
ALTER TABLE "challenges" ADD CONSTRAINT "challenges_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stages" ADD CONSTRAINT "stages_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "criteria" ADD CONSTRAINT "criteria_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "stages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_recruiter_id_fkey" FOREIGN KEY ("recruiter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_scores" ADD CONSTRAINT "assessment_scores_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_scores" ADD CONSTRAINT "assessment_scores_criterion_id_fkey" FOREIGN KEY ("criterion_id") REFERENCES "criteria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
````

## File: prisma/migrations/migration_lock.toml
````toml
# Please do not edit this file manually
# It should be added in your version-control system (e.g., Git)
provider = "postgresql"
````

## File: prisma/schema.prisma
````prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum UserRole {
  CANDIDATE
  RECRUITER
}

enum ApplicationStatus {
  APPLIED
  SUBMITTED
  ASSESSED
}

// === BAGIAN 1: AUTH & AKSES ===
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

  @@map("users")
}

// === BAGIAN 2: TANTANGAN & RUBRIK ===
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
  id           String   @id @default(uuid())
  challengeId  String   @map("challenge_id")
  name         String   @default("Tahap 1")
  instructions String
  order        Int      @default(1)
  createdAt    DateTime @default(now()) @map("created_at")

  challenge   Challenge    @relation(fields: [challengeId], references: [id], onDelete: Cascade)
  criteria    Criterion[]
  submissions Submission[]

  @@unique([challengeId, order])
  @@map("stages")
}

model Criterion {
  id          String  @id @default(uuid())
  stageId     String  @map("stage_id")
  name        String
  description String?
  weight      Int // Persentase 1-100; total per stageId wajib 100
  maxScore    Int     @default(5) @map("max_score")

  stage            Stage             @relation(fields: [stageId], references: [id], onDelete: Cascade)
  assessmentScores AssessmentScore[]

  @@index([stageId])
  @@map("criteria")
}

// === BAGIAN 3: LAMARAN & KIRIMAN KARYA ===
model Application {
  id          String            @id @default(uuid())
  challengeId String            @map("challenge_id")
  candidateId String            @map("candidate_id")
  status      ApplicationStatus @default(APPLIED)
  createdAt   DateTime          @default(now()) @map("created_at")
  updatedAt   DateTime          @updatedAt @map("updated_at")

  challenge   Challenge    @relation(fields: [challengeId], references: [id], onDelete: Cascade)
  candidate   User         @relation("CandidateApplications", fields: [candidateId], references: [id], onDelete: Cascade)
  submissions Submission[]

  @@unique([challengeId, candidateId])
  @@index([candidateId])
  @@map("applications")
}

model Submission {
  id            String   @id @default(uuid())
  applicationId String   @map("application_id")
  stageId       String   @map("stage_id")
  repositoryUrl String   @map("repository_url")
  summary       String
  submittedAt   DateTime @default(now()) @map("submitted_at")

  application Application @relation(fields: [applicationId], references: [id], onDelete: Cascade)
  stage       Stage       @relation(fields: [stageId], references: [id], onDelete: Cascade)
  assessment  Assessment?

  @@unique([applicationId, stageId])
  @@index([stageId])
  @@map("submissions")
}

// === BAGIAN 4: PENILAIAN & SKOR ===
model Assessment {
  id           String   @id @default(uuid())
  submissionId String   @unique @map("submission_id")
  recruiterId  String   @map("recruiter_id")
  totalScore   Decimal  @map("total_score") @db.Decimal(5, 2)
  notes        String?
  assessedAt   DateTime @default(now()) @map("assessed_at")

  submission Submission        @relation(fields: [submissionId], references: [id], onDelete: Cascade)
  recruiter  User              @relation("RecruiterAssessments", fields: [recruiterId], references: [id], onDelete: Cascade)
  scores     AssessmentScore[]

  @@index([recruiterId])
  @@map("assessments")
}

model AssessmentScore {
  id           String @id @default(uuid())
  assessmentId String @map("assessment_id")
  criterionId  String @map("criterion_id")
  score        Int // Wajib 1..5 (divalidasi di backend)

  assessment Assessment @relation(fields: [assessmentId], references: [id], onDelete: Cascade)
  criterion  Criterion  @relation(fields: [criterionId], references: [id], onDelete: Restrict)

  @@unique([assessmentId, criterionId])
  @@map("assessment_scores")
}
````

## File: prisma/seed.ts
````typescript
import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { UserRole } from "../src/generated/prisma/enums";

/**
 * Seed akun fiktif untuk pengujian lokal (idempoten, aman dijalankan berulang).
 * Spec: docs/spec.md §4.6
 *
 * Jalankan: npm run db:seed
 */

const SEED_USERS = [
  {
    name: "Recruiter Fiktif",
    email: "recruiter@proofhire.test",
    password: "Recruiter123!",
    role: UserRole.RECRUITER,
  },
  {
    name: "Kandidat Fiktif",
    email: "candidate@proofhire.test",
    password: "Candidate123!",
    role: UserRole.CANDIDATE,
  },
] as const;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum di-set. Salin .env.example menjadi .env.");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    for (const user of SEED_USERS) {
      const passwordHash = await hash(user.password, 10);

      await prisma.user.upsert({
        where: { email: user.email },
        update: { name: user.name, role: user.role, passwordHash },
        create: {
          name: user.name,
          email: user.email,
          role: user.role,
          passwordHash,
        },
      });

      console.log(`✓ ${user.role.padEnd(9)} ${user.email}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});
````

## File: src/app/(auth)/login/page.tsx
````typescript
import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Masuk — Bagian 1.
 * Kontrak: docs/spec.md §4.3 (API #2) dan §4.5.
 */
export default function LoginPage() {
  return (
    <PagePlaceholder
      section="Bagian 1 — Auth & Akses"
      title="Masuk"
      description="Form email + password dengan state loading, error (pesan generik), dan redirect sesuai role."
      endpoints={["POST /api/auth/login", "GET /api/auth/me"]}
    />
  );
}
````

## File: src/app/(auth)/register/page.tsx
````typescript
import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Daftar — Bagian 1.
 * Kontrak: docs/spec.md §4.3 (API #1) dan §4.5.
 */
export default function RegisterPage() {
  return (
    <PagePlaceholder
      section="Bagian 1 — Auth & Akses"
      title="Daftar"
      description="Form nama, email, password, dan pilihan role permanen (Kandidat / Recruiter)."
      endpoints={["POST /api/auth/register"]}
    />
  );
}
````

## File: src/app/api/applications/[id]/submissions/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #8 — Kirim karya (Bagian 3)
 * POST /api/applications/[id]/submissions — CANDIDATE
 * Spec: docs/spec.md §5
 *
 * Next 16: await context.params untuk mendapatkan application id.
 * Alur: requireAuth -> requireRole(CANDIDATE) -> verifikasi kepemilikan lamaran
 * -> validasi repositoryUrl + summary -> transaksi submission + status SUBMITTED.
 * 409 jika sudah pernah mengirim pada tahap yang sama.
 */
export function POST() {
  return notImplemented("Bagian 3 — POST /api/applications/[id]/submissions");
}
````

## File: src/app/api/auth/login/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #2 — Login (Bagian 1)
 * POST /api/auth/login — publik
 * Spec: docs/spec.md §4.3
 *
 * Pesan gagal wajib generik: "Email atau password salah" (401).
 */
export function POST() {
  return notImplemented("Bagian 1 — POST /api/auth/login");
}
````

## File: src/app/api/auth/logout/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * Logout (Bagian 1)
 * POST /api/auth/logout
 * Spec: docs/spec.md §4.3 (Endpoint Pendukung)
 *
 * Saat diimplementasikan: return successResponse + header Set-Cookie dari
 * buildClearAuthCookie() (lib/auth), agar demo pindah akun berjalan mulus.
 */
export function POST() {
  return notImplemented("Bagian 1 — POST /api/auth/logout");
}
````

## File: src/app/api/auth/me/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #3 — Profil Sendiri (Bagian 1)
 * GET /api/auth/me — terautentikasi (CANDIDATE/RECRUITER)
 * Spec: docs/spec.md §4.3
 *
 * Saat diimplementasikan:
 *   const user = await requireAuth(request);
 *   // ambil ulang dari DB via user.repo.findById(user.id), return DTO tanpa passwordHash.
 */
export function GET() {
  return notImplemented("Bagian 1 — GET /api/auth/me");
}
````

## File: src/app/api/auth/register/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #1 — Registrasi (Bagian 1)
 * POST /api/auth/register — publik
 * Spec: docs/spec.md §4.3
 *
 * Alur: validators/auth.schema.ts -> auth.service.ts -> user.repo.ts
 * Response sukses 201 + set cookie HttpOnly (lihat buildAuthCookie di lib/auth).
 */
export function POST() {
  return notImplemented("Bagian 1 — POST /api/auth/register");
}
````

## File: src/app/api/challenges/[id]/apply/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #7 — Lamar tantangan (Bagian 3)
 * POST /api/challenges/[id]/apply — CANDIDATE
 * Spec: docs/spec.md §5
 *
 * Next 16: await context.params untuk mendapatkan id.
 * Alur: requireAuth -> requireRole(CANDIDATE) -> submission.service.apply
 * 404 jika tantangan tidak ada; 409 jika sudah pernah melamar.
 */
export function POST() {
  return notImplemented("Bagian 3 — POST /api/challenges/[id]/apply");
}
````

## File: src/app/api/challenges/[id]/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #6 — Detail tantangan (Bagian 2)
 * GET /api/challenges/[id] — terautentikasi
 * Spec: docs/spec.md §5
 *
 * Next 16: context.params adalah Promise. Pola implementasi:
 *   export async function GET(_request: Request, context: RouteContext<"/api/challenges/[id]">) {
 *     const { id } = await context.params;
 *   }
 *
 * Recruiter: assertChallengeOwner + sertakan stages/criteria/kiriman.
 * Kandidat: detail + instruksi tahap 1 saja (sembunyikan criteria & skor).
 */
export function GET() {
  return notImplemented("Bagian 2 — GET /api/challenges/[id]");
}
````

## File: src/app/api/challenges/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #4 — Buat tantangan (Bagian 2)
 * POST /api/challenges — RECRUITER
 * Spec: docs/spec.md §5
 *
 * Alur: requireAuth -> requireRole(RECRUITER) -> challenge.schema -> challenge.service
 * Tolak 400 jika SUM(weight) !== 100 atau criteria kosong.
 */
export function POST() {
  return notImplemented("Bagian 2 — POST /api/challenges");
}

/**
 * API #5 — Daftar tantangan (Bagian 2)
 * GET /api/challenges — terautentikasi
 * Spec: docs/spec.md §5
 *
 * Recruiter: hanya miliknya. Kandidat: tantangan tersedia + status lamaran
 * miliknya, TANPA criteria dan skor.
 */
export function GET() {
  return notImplemented("Bagian 2 — GET /api/challenges");
}
````

## File: src/app/api/submissions/[id]/assessments/route.ts
````typescript
import { notImplemented } from "@/lib/errors";

/**
 * API #9 — Nilai karya (Bagian 4)
 * POST /api/submissions/[id]/assessments — RECRUITER
 * Spec: docs/spec.md §5
 *
 * Next 16: await context.params untuk mendapatkan submission id.
 * Alur: requireAuth -> requireRole(RECRUITER) -> verifikasi pemilik tantangan
 * -> validasi nilai 1..5 untuk setiap criterion -> hitung skor berbobot di service
 * -> transaksi assessment + assessment_scores + status ASSESSED.
 */
export function POST() {
  return notImplemented("Bagian 4 — POST /api/submissions/[id]/assessments");
}
````

## File: src/app/candidate/challenges/page.tsx
````typescript
import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Daftar Tantangan (Kandidat) — Bagian 3.
 * Kontrak: docs/spec.md §5 (API #5, #6, #7, #8).
 * Jangan tampilkan criteria / skor ke kandidat.
 */
export default function CandidateChallengesPage() {
  return (
    <PagePlaceholder
      section="Bagian 3 — Lamaran & Kiriman"
      title="Daftar Tantangan"
      description="Kandidat melihat tantangan tersedia, melamar maksimal sekali, lalu mengirim tautan repository dan ringkasan."
      endpoints={[
        "GET /api/challenges",
        "GET /api/challenges/[id]",
        "POST /api/challenges/[id]/apply",
        "POST /api/applications/[id]/submissions",
      ]}
    />
  );
}
````

## File: src/app/recruiter/assessments/page.tsx
````typescript
import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Penilaian (Recruiter) — Bagian 4.
 * Kontrak: docs/spec.md §5 (API #9).
 * Skor akhir dihitung backend, bukan di UI.
 */
export default function AssessmentsPage() {
  return (
    <PagePlaceholder
      section="Bagian 4 — Penilaian & Skor"
      title="Penilaian Karya"
      description="Recruiter pemilik tantangan melihat kiriman, memberi nilai 1–5 per kriteria, dan menerima skor berbobot 0–100."
      endpoints={["POST /api/submissions/[id]/assessments"]}
    />
  );
}
````

## File: src/app/recruiter/challenges/new/page.tsx
````typescript
import { PagePlaceholder } from "@/components/page-placeholder";

/**
 * Halaman Buat Tantangan (Recruiter) — Bagian 2.
 * Kontrak: docs/spec.md §5 (API #4).
 * Total bobot criteria wajib tepat 100%.
 */
export default function NewChallengePage() {
  return (
    <PagePlaceholder
      section="Bagian 2 — Tantangan & Rubrik"
      title="Buat Tantangan"
      description="Form judul, posisi, deskripsi, instruksi tahap 1, dan rubrik berbobot (total wajib 100%)."
      endpoints={["POST /api/challenges"]}
    />
  );
}
````

## File: src/app/globals.css
````css
@import "tailwindcss";
````

## File: src/app/layout.tsx
````typescript
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ProofHire — Seleksi Berbasis Karya",
  description:
    "Recruiter menyusun tantangan dan rubrik berbobot, kandidat mengirim karya, penilaian konsisten.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
````

## File: src/app/page.tsx
````typescript
import Link from "next/link";

const pages = [
  {
    href: "/login",
    title: "Masuk",
    owner: "Bagian 1 — Auth & Akses",
    note: "Form login, state loading/error, redirect sesuai role.",
  },
  {
    href: "/register",
    title: "Daftar",
    owner: "Bagian 1 — Auth & Akses",
    note: "Pilih role permanen CANDIDATE / RECRUITER.",
  },
  {
    href: "/candidate/challenges",
    title: "Daftar Tantangan (Kandidat)",
    owner: "Bagian 3 — Lamaran & Kiriman",
    note: "Lihat tantangan, lamar, kirim repository + ringkasan.",
  },
  {
    href: "/recruiter/challenges/new",
    title: "Buat Tantangan (Recruiter)",
    owner: "Bagian 2 — Tantangan & Rubrik",
    note: "Form tantangan + tahap 1 + rubrik berbobot 100%.",
  },
  {
    href: "/recruiter/assessments",
    title: "Penilaian (Recruiter)",
    owner: "Bagian 4 — Penilaian & Skor",
    note: "Nilai 1–5 per kriteria, skor berbobot 0–100.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-16">
      <header className="mb-12 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">ProofHire · Milestone 1</p>
        <h1 className="text-4xl font-semibold tracking-tight text-zinc-900">Seleksi Berbasis Karya</h1>
        <p className="max-w-2xl text-zinc-600">
          Skeleton aplikasi untuk kerja paralel 4 bagian. Setiap halaman dan endpoint memiliki pemilik yang
          jelas — lihat <code className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs">README.md</code>.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        {pages.map((page) => (
          <Link
            key={page.href}
            href={page.href}
            className="group rounded-2xl border border-zinc-200 bg-white p-6 transition hover:border-zinc-400 hover:shadow-sm"
          >
            <p className="text-xs font-medium text-zinc-500">{page.owner}</p>
            <h2 className="mt-2 text-lg font-semibold text-zinc-900 group-hover:underline">{page.title}</h2>
            <p className="mt-1 text-sm text-zinc-600">{page.note}</p>
            <p className="mt-4 text-xs text-zinc-400">{page.href}</p>
          </Link>
        ))}
      </section>

      <footer className="mt-12 border-t border-zinc-200 pt-6 text-sm text-zinc-500">
        Status: skeleton — API mengembalikan <code>501 NOT_IMPLEMENTED</code> sampai bagiannya dikerjakan.
      </footer>
    </main>
  );
}
````

## File: src/components/page-placeholder.tsx
````typescript
import Link from "next/link";

interface PagePlaceholderProps {
  section: string;
  title: string;
  description: string;
  endpoints?: string[];
}

export function PagePlaceholder({ section, title, description, endpoints }: PagePlaceholderProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">{section}</p>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">{title}</h1>
        <p className="text-zinc-600">{description}</p>
      </div>

      {endpoints?.length ? (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="mb-2 text-sm font-medium text-zinc-700">Endpoint terkait</p>
          <ul className="space-y-1 text-sm text-zinc-600">
            {endpoints.map((endpoint) => (
              <li key={endpoint}>
                <code className="rounded bg-white px-1.5 py-0.5 text-xs text-zinc-800">{endpoint}</code>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">
        Skeleton halaman. Ikuti desain Figma untuk tampilan dan <code>docs/spec.md</code> untuk aturan
        loading / error / success.
      </p>

      <Link className="text-sm font-medium text-blue-600 hover:underline" href="/">
        ← Kembali ke daftar halaman
      </Link>
    </main>
  );
}
````

## File: src/lib/api-client.ts
````typescript
import type { ApiResponse, ErrorDetail } from "@/lib/errors";

/**
 * Wrapper fetch untuk Client Components.
 * - Selalu mengirim cookie sesi (credentials: same-origin).
 * - Melempar ApiClientError jika envelope `success: false` atau HTTP error.
 * - Hanya untuk browser; Server Component memanggil service langsung.
 */

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: ErrorDetail[];

  constructor(message: string, options: { code: string; status: number; details?: ErrorDetail[] }) {
    super(message);
    this.name = "ApiClientError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, { ...init, headers, credentials: "same-origin" });

  let body: ApiResponse<T> | null = null;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    // Biarkan null; ditangani sebagai respons tidak valid di bawah.
  }

  if (!response.ok || !body || body.success === false) {
    const failure = body && body.success === false ? body.error : null;
    throw new ApiClientError(failure?.message ?? `Permintaan gagal (HTTP ${response.status})`, {
      code: failure?.code ?? "INTERNAL_ERROR",
      status: response.status,
      details: failure?.details,
    });
  }

  return body.data;
}
````

## File: src/lib/auth.ts
````typescript
import { AppError } from "@/lib/errors";
import {
  AUTH_COOKIE_NAME,
  AUTH_MAX_AGE_SECONDS,
  signToken,
  verifyToken,
  type AuthRole,
  type JwtPayload,
} from "@/lib/jwt";
import { prisma } from "@/lib/prisma";

/**
 * Helper otorisasi bersama — Bagian 1 (PR #0/#1).
 * Semua route handler WAJIB memakai helper ini agar aturan 401/403 konsisten.
 * Jangan import file ini dari src/proxy.ts (proxy cukup memakai @/lib/jwt).
 */

export { AUTH_COOKIE_NAME, signToken, verifyToken };
export type { AuthRole, JwtPayload };

export interface AuthUser {
  id: string;
  email: string;
  role: AuthRole;
}

function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    if (key === name) return decodeURIComponent(part.slice(separator + 1).trim());
  }

  return null;
}

/** Cookie `proofhire_token` didahulukan, lalu fallback `Authorization: Bearer`. */
export function getTokenFromRequest(request: Request): string | null {
  const cookieToken = readCookie(request, AUTH_COOKIE_NAME);
  if (cookieToken) return cookieToken;

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const bearerToken = authorization.slice("Bearer ".length).trim();
  return bearerToken || null;
}

/** Lempar 401 bila token tidak ada / tidak valid / kadaluarsa. */
export async function requireAuth(request: Request): Promise<AuthUser> {
  const token = getTokenFromRequest(request);
  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Token autentikasi tidak ditemukan");
  }

  const payload = await verifyToken(token);
  if (!payload) {
    throw new AppError(401, "UNAUTHORIZED", "Token tidak valid atau sudah kadaluarsa");
  }

  return { id: payload.sub, email: payload.email, role: payload.role };
}

/** Lempar 403 bila role user tidak sesuai. */
export function requireRole(user: AuthUser, allowedRole: AuthRole): void {
  if (user.role !== allowedRole) {
    throw new AppError(403, "FORBIDDEN", "Anda tidak memiliki akses untuk aksi ini");
  }
}

/** 404 bila tantangan tidak ada, 403 bila bukan milik recruiter tersebut. */
export async function assertChallengeOwner(challengeId: string, recruiterId: string): Promise<void> {
  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
    select: { recruiterId: true },
  });

  if (!challenge) {
    throw new AppError(404, "NOT_FOUND", "Tantangan tidak ditemukan");
  }

  if (challenge.recruiterId !== recruiterId) {
    throw new AppError(403, "FORBIDDEN", "Tantangan ini bukan milik Anda");
  }
}

export function buildAuthCookie(token: string): string {
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Lax",
    "Path=/",
    `Max-Age=${AUTH_MAX_AGE_SECONDS}`,
  ];

  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  return parts.join("; ");
}

export function buildClearAuthCookie(): string {
  const parts = [`${AUTH_COOKIE_NAME}=`, "HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=0"];

  if (process.env.NODE_ENV === "production") {
    parts.push("Secure");
  }

  return parts.join("; ");
}
````

## File: src/lib/errors.ts
````typescript
/**
 * Kontrak respons API standar (wajib untuk semua endpoint).
 * Spec: docs/spec.md §2 "Standar Format Respons API"
 */

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INTERNAL_ERROR";

export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiFailure {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: ErrorDetail[];
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/**
 * Error yang dilempar dari service/repository dan diterjemahkan route handler
 * menjadi HTTP response. Jangan melempar Error biasa untuk error yang diketahui.
 */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details?: ErrorDetail[];

  constructor(status: number, code: ErrorCode, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function successResponse<T>(data: T, message = "Berhasil", status = 200): Response {
  const body: ApiSuccess<T> = { success: true, message, data };
  return Response.json(body, { status });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const body: ApiFailure = {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    };
    return Response.json(body, { status: error.status });
  }

  // Jangan bocorkan stack trace / detail internal ke klien.
  console.error("[api] unhandled error:", error);
  const body: ApiFailure = {
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Terjadi kesalahan pada server" },
  };
  return Response.json(body, { status: 500 });
}

/**
 * HANYA untuk route handler skeleton. Hapus pemakaian ini saat endpoint
 * diimplementasikan oleh PIC masing-masing bagian.
 */
export function notImplemented(owner: string): Response {
  return Response.json(
    {
      success: false,
      error: { code: "NOT_IMPLEMENTED", message: `Belum diimplementasikan — ${owner}` },
    },
    { status: 501 },
  );
}
````

## File: src/lib/jwt.ts
````typescript
import { SignJWT, jwtVerify } from "jose";

/**
 * Utilitas JWT murni (tanpa Prisma / Request / Response).
 * Dipakai oleh route handler DAN src/proxy.ts, jadi file ini harus tetap ringan.
 */

export const AUTH_COOKIE_NAME = "proofhire_token";
export const AUTH_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export type AuthRole = "CANDIDATE" | "RECRUITER";

export interface JwtPayload {
  sub: string; // user.id
  email: string;
  role: AuthRole;
  iat?: number;
  exp?: number;
}

export interface TokenUser {
  id: string;
  email: string;
  role: AuthRole;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET wajib diisi dan minimal 32 karakter");
  }
  return new TextEncoder().encode(secret);
}

export async function signToken(user: TokenUser): Promise<string> {
  return new SignJWT({ email: user.email, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN ?? "7d")
    .sign(getSecretKey());
}

/**
 * Mengembalikan null untuk token yang tidak valid/kadaluarsa, sehingga pemanggil
 * (proxy/requireAuth) bisa memilih response yang tepat tanpa try/catch.
 */
export async function verifyToken(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());

    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }
    if (payload.role !== "CANDIDATE" && payload.role !== "RECRUITER") {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
````

## File: src/lib/prisma.ts
````typescript
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Singleton Prisma Client (Prisma 7 + driver adapter).
 * Jangan membuat `new PrismaClient()` di tempat lain — selalu import `prisma`.
 */

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum di-set. Salin .env.example menjadi .env.");
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
````

## File: src/repositories/assessment.repo.ts
````typescript
/**
 * Bagian 4 — Assessment Repository
 * Owner: PIC Bagian 4
 * Spec: docs/spec.md §5 — API #9
 *
 * Hanya operasi Prisma untuk assessments/assessment_scores. Tanpa HTTP/aturan bisnis.
 */
export {};
````

## File: src/repositories/challenge.repo.ts
````typescript
/**
 * Bagian 2 — Challenge Repository
 * Owner: PIC Bagian 2
 * Spec: docs/spec.md §5 — API #4–#6
 *
 * Hanya operasi Prisma untuk challenges/stages/criteria. Tanpa HTTP/aturan bisnis.
 */
export {};
````

## File: src/repositories/submission.repo.ts
````typescript
/**
 * Bagian 3 — Submission Repository
 * Owner: PIC Bagian 3
 * Spec: docs/spec.md §5 — API #7–#8
 *
 * Hanya operasi Prisma untuk applications/submissions. Tanpa HTTP/aturan bisnis.
 */
export {};
````

## File: src/repositories/user.repo.ts
````typescript
/**
 * Bagian 1 — User Repository
 * Owner: PIC Bagian 1
 * Spec: docs/spec.md §4.3
 *
 * Hanya operasi Prisma untuk tabel users. Tanpa HTTP/aturan bisnis.
 * Contoh yang akan ditambahkan: findByEmail(email), findById(id), create(data).
 */
export {};
````

## File: src/services/assessment.service.ts
````typescript
/**
 * Bagian 4 — Assessment Service
 * Owner: PIC Bagian 4
 * Spec: docs/spec.md §5 — API #9
 *
 * Aturan bisnis:
 * - hanya recruiter pemilik tantangan dari submission tersebut (403)
 * - semua criterion tahap 1 wajib dinilai dengan bilangan bulat 1..5
 * - total_score = round(SUM(weight * score / 5), 2)  -> Decimal(5, 2)
 * - simpan assessment + assessment_scores + update status ASSESSED dalam satu transaksi
 *
 * Dilarang import Request/Response di layer ini.
 */
export {};
````

## File: src/services/auth.service.ts
````typescript
/**
 * Bagian 1 — Auth Service
 * Owner: PIC Bagian 1
 * Spec: docs/spec.md §4.3 — API #1–#3
 *
 * Aturan bisnis:
 * - normalisasi email (trim + lowercase) dan tolak duplikat dengan 409
 * - hash password bcrypt (rounds 10/12), JANGAN pernah mengembalikan passwordHash
 * - pesan login gagal harus generik (cegah account enumeration)
 *
 * Dilarang import Request/Response di layer ini. Gunakan user.repo.ts + lib/auth.
 */
export {};
````

## File: src/services/challenge.service.ts
````typescript
/**
 * Bagian 2 — Challenge Service
 * Owner: PIC Bagian 2
 * Spec: docs/spec.md §5 — API #4–#6
 *
 * Aturan bisnis:
 * - criteria tidak boleh kosong dan SUM(weight) harus tepat 100 (400)
 * - simpan challenge + stage (order 1) + criteria dalam satu transaksi
 * - recruiter hanya boleh melihat tantangan miliknya
 * - kandidat tidak boleh menerima criteria/skor
 *
 * Dilarang import Request/Response di layer ini.
 */
export {};
````

## File: src/services/submission.service.ts
````typescript
/**
 * Bagian 3 — Submission Service
 * Owner: PIC Bagian 3
 * Spec: docs/spec.md §5 — API #7–#8
 *
 * Aturan bisnis:
 * - buat application; unique (challengeId, candidateId) -> 409
 * - verifikasi lamaran milik kandidat (403)
 * - simpan submission + update status APPLIED -> SUBMITTED dalam satu transaksi
 * - tolak kiriman kedua pada tahap yang sama (409)
 *
 * Dilarang import Request/Response di layer ini.
 */
export {};
````

## File: src/validators/assessment.schema.ts
````typescript
/**
 * Bagian 4 — Penilaian & Skor Berbobot
 * Owner: PIC Bagian 4
 * Spec: docs/spec.md §5 — API #9 (nilai karya)
 *
 * TODO: skema Zod untuk daftar nilai per criterion (bulat 1..5).
 * Perhitungan skor akhir dilakukan di service, bukan di validator.
 */
export {};
````

## File: src/validators/auth.schema.ts
````typescript
/**
 * Bagian 1 — Auth & Akses
 * Owner: PIC Bagian 1
 * Spec: docs/spec.md §4.3 — API #1 (register), #2 (login)
 *
 * TODO: skema Zod untuk payload register/login.
 * Validator hanya memvalidasi bentuk input; jangan taruh aturan bisnis di sini.
 */
export {};
````

## File: src/validators/challenge.schema.ts
````typescript
/**
 * Bagian 2 — Tantangan & Rubrik
 * Owner: PIC Bagian 2
 * Spec: docs/spec.md §5 — API #4 (buat tantangan)
 *
 * TODO: skema Zod untuk challenge + stage + criteria[].
 * Aturan bisnis (total bobot tepat 100%) tetap divalidasi di service.
 */
export {};
````

## File: src/validators/submission.schema.ts
````typescript
/**
 * Bagian 3 — Lamaran & Kiriman Karya
 * Owner: PIC Bagian 3
 * Spec: docs/spec.md §5 — API #8 (kirim karya)
 *
 * TODO: skema Zod untuk repositoryUrl dan summary.
 */
export {};
````

## File: src/proxy.ts
````typescript
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, verifyToken } from "@/lib/jwt";

/**
 * Next.js 16 mengganti nama `middleware.ts` menjadi `proxy.ts`.
 * Ini hanya pengecekan optimistis (redirect UX), BUKAN otorisasi final:
 * setiap API route tetap wajib memanggil requireAuth/requireRole.
 *
 * Spec: docs/spec.md §4.5 (Proteksi Route). Padanan `src/middleware.ts` di spec.
 */

const CANDIDATE_HOME = "/candidate/challenges";
const RECRUITER_HOME = "/recruiter/challenges/new";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isCandidateArea = pathname.startsWith("/candidate");
  const isRecruiterArea = pathname.startsWith("/recruiter");

  if (!isCandidateArea && !isRecruiterArea) {
    return NextResponse.next();
  }

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = token ? await verifyToken(token) : null;

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isCandidateArea && session.role !== "CANDIDATE") {
    return NextResponse.redirect(new URL(RECRUITER_HOME, request.url));
  }

  if (isRecruiterArea && session.role !== "RECRUITER") {
    return NextResponse.redirect(new URL(CANDIDATE_HOME, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/candidate/:path*", "/recruiter/:path*"],
};
````

## File: .env.example
````
# Supabase PostgreSQL
# Prisma CLI reads this file (.env), not .env.local. Next.js reads both.
# Pooler username is postgres.<project-ref> (copy the exact URI from Dashboard → Connect)

# DATABASE_URL: transaction pooler (port 6543)
DATABASE_URL="postgresql://USER:PASSWORD@HOST:6543/DATABASE?pgbouncer=true&uselibpqcompat=true&sslmode=require"

# DIRECT_URL: direct connection or session pooler (port 5432) for migrations
DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?uselibpqcompat=true&sslmode=require"

# JWT signing secret (minimum 32 characters)
JWT_SECRET="replace-with-a-random-secret-at-least-32-characters"
JWT_EXPIRES_IN="7d"

# Opsional: konfigurasi cookie
NODE_ENV="development"
````

## File: .gitignore
````
# See https://help.github.com/articles/ignoring-files/ for more about ignoring files.

# dependencies
/node_modules
/.pnp
.pnp.*
.yarn/*
!.yarn/patches
!.yarn/plugins
!.yarn/releases
!.yarn/versions

# testing
/coverage

# next.js
/.next/
/out/

# prisma
/src/generated/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*
.pnpm-debug.log*

# env files (can opt-in for committing if needed)
.env*
!.env.example

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts
````

## File: AGENTS.md
````markdown
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
````

## File: eslint.config.mjs
````javascript
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Prisma generated client
    "src/generated/**",
  ]),
]);

export default eslintConfig;
````

## File: next.config.ts
````typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
````

## File: package.json
````json
{
  "name": "proofhire",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "typecheck": "next typegen && tsc --noEmit",
    "postinstall": "prisma generate",
    "db:generate": "prisma generate",
    "db:migrate": "prisma migrate dev",
    "db:seed": "prisma db seed"
  },
  "dependencies": {
    "@prisma/adapter-pg": "7.10.1",
    "@prisma/client": "7.10.1",
    "bcryptjs": "^3.0.3",
    "jose": "^6.3.1",
    "next": "16.5.1",
    "pg": "^8.23.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@tailwindcss/turbopack": "4.3.3",
    "@types/node": "^20",
    "@types/pg": "^8.23.1",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "dotenv": "^18.0.10",
    "eslint": "^10",
    "eslint-config-next": "16.5.1",
    "prisma": "7.10.1",
    "tailwindcss": "4.3.3",
    "tsx": "^4.23.15",
    "typescript": "^5"
  },
  "allowScripts": {
    "esbuild@0.28.2": true,
    "prisma@7.10.1": true,
    "@prisma/engines@7.10.1": true
  },
  "overrides": {
    "effect": "3.22.6"
  }
}
````

## File: prisma.config.ts
````typescript
import "dotenv/config";
import { defineConfig } from "prisma/config";

const directUrl = process.env.DIRECT_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  ...(directUrl ? { datasource: { url: directUrl } } : {}),
});
````

## File: README.md
````markdown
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
````

## File: tsconfig.json
````json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./src/*"]
    }
  },
  "include": [
    "next-env.d.ts",
    "**/*.ts",
    "**/*.tsx",
    ".next/types/**/*.ts",
    ".next/dev/types/**/*.ts",
    "**/*.mts"
  ],
  "exclude": ["node_modules"]
}
````
