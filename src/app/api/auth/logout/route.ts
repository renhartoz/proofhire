import { buildClearAuthCookie } from "@/lib/auth";
import { successResponse } from "@/lib/errors";

/**
 * Logout (Bagian 1)
 * POST /api/auth/logout
 * Spec: docs/spec.md §4.3 (Endpoint Pendukung)
 *
 * Saat diimplementasikan: return successResponse + header Set-Cookie dari
 * buildClearAuthCookie() (lib/auth), agar demo pindah akun berjalan mulus.
 */
export function POST(): Response {
  const response = successResponse({}, "Logout berhasil", 200);
  response.headers.append("Set-Cookie", buildClearAuthCookie());
  return response;
}
