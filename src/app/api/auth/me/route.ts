import { unstable_rethrow } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { getCurrentUser } from "@/services/auth.service";

/**
 * API #3 — Profil Sendiri (Bagian 1)
 * GET /api/auth/me — terautentikasi (CANDIDATE/RECRUITER)
 * Spec: Milestone 1 Technical Document §4.3
 *
 * Memverifikasi token (cookie atau Bearer), mengambil ulang user dari DB,
 * dan mengembalikan DTO aman tanpa passwordHash.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const authUser = await requireAuth(request);
    const user = await getCurrentUser(authUser.id);
    return successResponse({ user }, "Profil pengguna berhasil diambil", 200);
  } catch (error) {
    unstable_rethrow(error);
    return errorResponse(error);
  }
}
