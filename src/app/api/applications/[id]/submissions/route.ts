import { requireAuth, requireRole } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { submitWork } from "@/services/submission.service";

/**
 * API #8 — Kirim karya (Bagian 3)
 * POST /api/applications/[id]/submissions — CANDIDATE
 * Spec: Milestone 1 Technical Document §5
 */
async function readJsonSafely(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.trim().length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export async function POST(
  request: Request,
  context: RouteContext<"/api/applications/[id]/submissions">,
): Promise<Response> {
  try {
    const user = await requireAuth(request);
    requireRole(user, "CANDIDATE");

    const { id: applicationId } = await context.params;
    const rawInput = await readJsonSafely(request);

    const submission = await submitWork({
      applicationId,
      candidateId: user.id,
      rawInput,
    });

    return successResponse(submission, "Karya berhasil dikirim", 201);
  } catch (error) {
    return errorResponse(error);
  }
}
