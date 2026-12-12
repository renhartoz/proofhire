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
