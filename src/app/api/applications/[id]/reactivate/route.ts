import { requireAuth, requireRole } from "@/lib/auth";
import {
  AppError,
  errorResponse,
  successResponse,
  type ErrorDetail,
} from "@/lib/errors";
import { reactivateApplication } from "@/services/audit.service";
import {
  applicationIdParamSchema,
  reactivateApplicationSchema,
} from "@/validators/assessment.schema";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * API #8 — Reaktivasi lamaran gugur (Bagian 3)
 * POST /api/applications/[id]/reactivate — RECRUITER
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    requireRole(user, "RECRUITER");

    const rawParams = await context.params;
    const parsedParams = applicationIdParamSchema.safeParse(rawParams);
    if (!parsedParams.success) {
      const details: ErrorDetail[] = parsedParams.error.issues.map((issue) => ({
        field: issue.path.join(".") || "id",
        message: issue.message,
      }));
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Parameter ID lamaran tidak valid",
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

    const parsedBody = reactivateApplicationSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const details: ErrorDetail[] = parsedBody.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }));
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Alasan reaktivasi tidak valid",
        details,
      );
    }

    const result = await reactivateApplication(
      parsedParams.data.id,
      user.id,
      parsedBody.data,
    );

    return successResponse(result, "Lamaran berhasil diaktifkan kembali", 200);
  } catch (error: unknown) {
    return errorResponse(error);
  }
}