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
