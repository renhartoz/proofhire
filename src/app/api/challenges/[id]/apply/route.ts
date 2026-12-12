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
