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
