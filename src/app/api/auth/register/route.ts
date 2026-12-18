import { buildAuthCookie } from "@/lib/auth";
import { AppError, errorResponse, successResponse } from "@/lib/errors";
import { registerUser } from "@/services/auth.service";
import { formatZodErrors, registerSchema } from "@/validators/auth.schema";
import { parseJsonBody } from "../_lib/parse-body";

/**
 * API #1 — Registrasi (Bagian 1)
 * POST /api/auth/register — publik
 * Spec: docs/spec.md §4.3
 *
 * Alur: validators/auth.schema.ts -> auth.service.ts -> user.repo.ts
 * Response sukses 201 + set cookie HttpOnly (lihat buildAuthCookie di lib/auth).
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await parseJsonBody(request);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      const details = formatZodErrors(parsed.error);
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        details[0]?.message ?? "Data registrasi tidak valid",
        details,
      );
    }

    const { user, token } = await registerUser(parsed.data);
    const response = successResponse({ user }, "Registrasi berhasil", 201);
    response.headers.append("Set-Cookie", buildAuthCookie(token));
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
