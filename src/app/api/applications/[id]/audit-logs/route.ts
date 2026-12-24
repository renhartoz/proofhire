import { requireAuth, requireRole } from "@/lib/auth";
import {
  AppError,
  errorResponse,
  successResponse,
  type ErrorDetail,
} from "@/lib/errors";
import { getApplicationAuditLogs } from "@/services/audit.service";
import { applicationIdParamSchema } from "@/validators/assessment.schema";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * API #7 — Daftar audit log lamaran (Bagian 3)
 * GET /api/applications/[id]/audit-logs — RECRUITER
 */
export async function GET(request: Request, context: RouteContext) {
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

    const result = await getApplicationAuditLogs(parsedParams.data.id, user.id);
    return successResponse(result, "Riwayat audit log berhasil diambil", 200);
  } catch (error: unknown) {
    return errorResponse(error);
  }
}