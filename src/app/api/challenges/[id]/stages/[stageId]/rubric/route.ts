import { requireAuth, requireRole } from "@/lib/auth";
import { AppError, errorResponse, successResponse } from "@/lib/errors";
import { updateStageRubric } from "@/services/challenge.service";
import {
  challengeIdSchema,
  formatZodErrors,
  stageIdSchema,
  updateStageRubricSchema,
} from "@/validators/challenge.schema";

/**
 * API #1/#2/#3 (M2) — Perbarui rubrik tahap
 * PATCH /api/challenges/[id]/stages/[stageId]/rubric — RECRUITER
 *
 * Alur: requireAuth -> requireRole(RECRUITER) -> validasi params -> schema -> service
 * Tolak 409 RUBRIC_LOCKED bila tahap sudah terkunci; tidak pernah mengubah `order`.
 */
export async function PATCH(
  request: Request,
  context: RouteContext<"/api/challenges/[id]/stages/[stageId]/rubric">,
): Promise<Response> {
  try {
    const user = await requireAuth(request);
    requireRole(user, "RECRUITER");
    const { id, stageId } = await context.params;

    const parsedId = challengeIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID tantangan tidak valid", [
        { field: "id", message: "Format ID tantangan tidak valid" },
      ]);
    }

    const parsedStageId = stageIdSchema.safeParse(stageId);
    if (!parsedStageId.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID tahap tidak valid", [
        { field: "stageId", message: "Format ID tahap tidak valid" },
      ]);
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      const message = "Body request harus berupa JSON yang valid";
      throw new AppError(400, "VALIDATION_ERROR", message, [{ field: "body", message }]);
    }

    const parsedBody = updateStageRubricSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const details = formatZodErrors(parsedBody.error);
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        details[0]?.message ?? "Data rubrik tidak valid",
        details,
      );
    }

    const { stage } = await updateStageRubric(
      user,
      parsedId.data,
      parsedStageId.data,
      parsedBody.data,
    );
    return successResponse({ stage }, "Rubrik tahap berhasil diperbarui", 200);
  } catch (error) {
    return errorResponse(error);
  }
}
