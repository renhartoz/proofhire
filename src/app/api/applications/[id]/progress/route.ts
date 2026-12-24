import { requireAuth, requireRole } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { getCandidateProgress } from "@/services/progress.service";

/**
 * M2 Fungsi 5 — Progress Tracker Kandidat
 * GET /api/applications/[id]/progress — CANDIDATE
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/applications/[id]/progress">,
): Promise<Response> {
  try {
    const user = await requireAuth(request);
    requireRole(user, "CANDIDATE");

    const { id: applicationId } = await context.params;

    const progress = await getCandidateProgress({
      applicationId,
      candidateId: user.id,
    });

    return successResponse(progress, "Progres lamaran berhasil diambil");
  } catch (error) {
    return errorResponse(error);
  }
}
