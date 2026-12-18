import { unstable_rethrow } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { getCurrentUser } from "@/services/auth.service";

/**
 * API #3 — Profil Sendiri (Bagian 1)
 * GET /api/auth/me — terautentikasi (CANDIDATE/RECRUITER)
 * Spec: docs/spec.md §4.3
 *
 * Saat diimplementasikan:
 *   const user = await requireAuth(request);
 *   // ambil ulang dari DB via user.repo.findById(user.id), return DTO tanpa passwordHash.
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
