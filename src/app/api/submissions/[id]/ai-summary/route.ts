import { requireAuth, requireRole } from "@/lib/auth";
import {
  AppError,
  errorResponse,
  successResponse,
  type ErrorDetail,
} from "@/lib/errors";
import {
  generateSubmissionAiSummary,
  getSubmissionAiSummary,
} from "@/services/ai-summary.service";
import {
  generateAiSummaryBodySchema,
  submissionIdParamSchema,
} from "@/validators/ai-summary.schema";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function parseSubmissionId(context: RouteContext): Promise<string> {
  const rawParams = await context.params;
  const parsed = submissionIdParamSchema.safeParse(rawParams);

  if (!parsed.success) {
    const details: ErrorDetail[] = parsed.error.issues.map((issue) => ({
      field: issue.path.join(".") || "id",
      message: issue.message,
    }));
    throw new AppError(400, "VALIDATION_ERROR", "Parameter ID kiriman tidak valid", details);
  }

  return parsed.data.id;
}

/**
 * API #9 — Ambil cache ringkasan AI (tanpa memanggil LLM)
 * GET /api/submissions/[id]/ai-summary — RECRUITER
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    requireRole(user, "RECRUITER");

    const submissionId = await parseSubmissionId(context);
    const summary = await getSubmissionAiSummary(submissionId, user.id);

    const message = summary
      ? "Ringkasan AI berhasil diambil dari cache"
      : "Ringkasan AI belum tersedia untuk kiriman ini";

    return successResponse(summary, message, 200);
  } catch (error: unknown) {
    return errorResponse(error);
  }
}

/**
 * API #10 — Buat / buat ulang ringkasan AI (dengan timeout 8d, maks 1 retry, & fallback)
 * POST /api/submissions/[id]/ai-summary — RECRUITER
 */
export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireAuth(request);
    requireRole(user, "RECRUITER");

    const submissionId = await parseSubmissionId(context);

    // Body bersifat opsional: jika kosong, anggap `{}`
    const rawText = await request.text();
    let rawBody: unknown = {};

    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        throw new AppError(400, "VALIDATION_ERROR", "Format JSON request body tidak valid");
      }
    }

    const parsedBody = generateAiSummaryBodySchema.safeParse(rawBody);
    if (!parsedBody.success) {
      const details: ErrorDetail[] = parsedBody.error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
      }));
      throw new AppError(400, "VALIDATION_ERROR", "Data permintaan ringkasan AI tidak valid", details);
    }

    const result = await generateSubmissionAiSummary(
      submissionId,
      user.id,
      parsedBody.data,
    );

    const message = !result.available
      ? "Ringkasan AI tidak tersedia, menampilkan ringkasan asli kandidat"
      : result.cached
        ? "Ringkasan AI berhasil diambil dari cache"
        : "Ringkasan AI berhasil dibuat";

    return successResponse(result, message, 200);
  } catch (error: unknown) {
    return errorResponse(error);
  }
}
