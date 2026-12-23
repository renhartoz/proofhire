import { buildAuthCookie } from "@/lib/auth";
import { errorResponse, successResponse } from "@/lib/errors";
import { loginUser } from "@/services/auth.service";
import { loginSchema } from "@/validators/auth.schema";
import { parseAndValidateAuthBody } from "../_lib/parse-body";

/**
 * API #2 — Login (Bagian 1)
 * POST /api/auth/login — publik
 * Spec: Milestone 1 Technical Document §4.3
 *
 * Pesan gagal wajib generik: "Email atau password salah" (401).
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseAndValidateAuthBody(request, loginSchema, "Data login tidak valid");
    const { user, token } = await loginUser(input);

    const response = successResponse({ user }, "Login berhasil", 200);
    response.headers.append("Set-Cookie", buildAuthCookie(token));
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
