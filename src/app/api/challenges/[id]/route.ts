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
