import { requireAuth, requireRole } from "@/lib/auth";
import {
  AppError,
  errorResponse,
  successResponse,
  type ErrorDetail,
} from "@/lib/errors";
import { submitSubmissionAssessment } from "@/services/assessment.service";
import {
  createAssessmentSchema,
  submissionIdParamSchema,
} from "@/validators/assessment.schema";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * API #6 — Nilai karya & evaluasi tahap (Bagian 3)
 * POST /api/submissions/[id]/assessments — RECRUITER
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    requireRole(user, "RECRUITER");

    const rawParams = await context.params;
    const parsedParams = submissionIdParamSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      const details: ErrorDetail[] = parsedParams.error.issues.map((issue) => ({
        field: issue.path.join(".") || "id",
        message: issue.message,
      }));
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Parameter ID kiriman tidak valid",
        details,
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Format JSON request body tidak valid",
      );
    }

    const parsedBody = createAssessmentSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const details: ErrorDetail[] = parsedBody.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }));
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Data penilaian tidak valid",
        details,
      );
    }

    const result = await submitSubmissionAssessment(
      parsedParams.data.id,
      user.id,
      parsedBody.data,
    );

    return successResponse(result, "Penilaian berhasil disimpan", 201);
  } catch (error: unknown) {
    return errorResponse(error);
  }
}