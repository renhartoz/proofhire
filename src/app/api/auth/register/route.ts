import { buildAuthCookie } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { registerUser } from "@/services/auth.service";
import { registerSchema } from "@/validators/auth.schema";
import { parseAndValidateAuthBody } from "../_lib/parse-body";

/**
 * API #1 — Registrasi (Bagian 1)
 * POST /api/auth/register — publik
 * Spec: Milestone 1 Technical Document §4.3
 *
 * Alur: validators/auth.schema.ts -> auth.service.ts -> user.repo.ts
 * Response sukses 201 + set cookie HttpOnly (lihat buildAuthCookie di lib/auth).
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseAndValidateAuthBody(
      request,
      registerSchema,
      "Data registrasi tidak valid",
    );
    const { user, token } = await registerUser(input);

    const response = successResponse({ user }, "Registrasi berhasil", 201);
    response.headers.append("Set-Cookie", buildAuthCookie(token));
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
