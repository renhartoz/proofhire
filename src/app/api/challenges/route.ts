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
