import { buildAuthCookie } from "@/lib/auth";
import { AppError, errorResponse, successResponse } from "@/lib/errors";
import { loginUser } from "@/services/auth.service";
import { formatZodErrors, loginSchema } from "@/validators/auth.schema";
import { parseJsonBody } from "../_lib/parse-body";

/**
 * API #2 — Login (Bagian 1)
 * POST /api/auth/login — publik
 * Spec: docs/spec.md §4.3
 *
 * Pesan gagal wajib generik: "Email atau password salah" (401).
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await parseJsonBody(request);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      const details = formatZodErrors(parsed.error);
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        details[0]?.message ?? "Data login tidak valid",
        details,
      );
    }

    const { user, token } = await loginUser(parsed.data);
    const response = successResponse({ user }, "Login berhasil", 200);
    response.headers.append("Set-Cookie", buildAuthCookie(token));
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
