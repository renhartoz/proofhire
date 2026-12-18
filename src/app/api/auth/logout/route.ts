import { buildClearAuthCookie } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";

/**
 * Logout (Bagian 1)
 * POST /api/auth/logout — publik
 * Spec: Milestone 1 Technical Document §4.3 (Endpoint Pendukung)
 *
 * Menghapus cookie proofhire_token (Max-Age=0) agar pengujian pindah akun lancar.
 */
export function POST(): Response {
  try {
    const response = successResponse({}, "Logout berhasil", 200);
    response.headers.append("Set-Cookie", buildClearAuthCookie());
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
