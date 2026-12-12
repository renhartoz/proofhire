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
