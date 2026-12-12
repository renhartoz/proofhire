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
