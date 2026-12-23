import { requireAuth, requireRole } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { applyToChallenge } from "@/services/submission.service";

/**
 * API #7 — Lamar tantangan (Bagian 3)
 * POST /api/challenges/[id]/apply — CANDIDATE
 * Spec: Milestone 1 Technical Document §5
 */
export async function POST(
  request: Request,
  context: RouteContext<"/api/challenges/[id]/apply">,
): Promise<Response> {
  try {
    const user = await requireAuth(request);
    requireRole(user, "CANDIDATE");

    const { id: challengeId } = await context.params;

    const application = await applyToChallenge({
      challengeId,
      candidateId: user.id,
    });

    return successResponse(application, "Lamaran berhasil dikirim", 201);
  } catch (error) {
    return errorResponse(error);
  }
}
