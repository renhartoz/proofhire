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
