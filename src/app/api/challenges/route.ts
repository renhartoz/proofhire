import { requireAuth, requireRole } from "@/lib/auth";
import { AppError, errorResponse, successResponse } from "@/lib/errors";
import { createChallenge, listChallenges } from "@/services/challenge.service";
import { createChallengeSchema, formatZodErrors } from "@/validators/challenge.schema";

/**
 * API #4 — Buat tantangan (Bagian 2)
 * POST /api/challenges — RECRUITER
 * Spec: Milestone 1 Technical Document §5
 *
 * Alur: requireAuth -> requireRole(RECRUITER) -> challenge.schema -> challenge.service
 * Tolak 400 jika SUM(weight) !== 100 atau criteria kosong.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const user = await requireAuth(request);
    requireRole(user, "RECRUITER");

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      const message = "Body request harus berupa JSON yang valid";
      throw new AppError(400, "VALIDATION_ERROR", message, [{ field: "body", message }]);
    }

    const parsed = createChallengeSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = formatZodErrors(parsed.error);
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        details[0]?.message ?? "Data tantangan tidak valid",
        details,
      );
    }

    const challenge = await createChallenge(user, parsed.data);
    return successResponse({ challenge }, "Tantangan berhasil dibuat", 201);
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * API #5 — Daftar tantangan (Bagian 2)
 * GET /api/challenges — terautentikasi
 * Spec: Milestone 1 Technical Document §5
 *
 * Recruiter: hanya miliknya. Kandidat: tantangan tersedia + status lamaran
 * miliknya, TANPA criteria dan skor.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const user = await requireAuth(request);
    const challenges = await listChallenges(user);
    return successResponse({ challenges }, "Daftar tantangan berhasil diambil", 200);
  } catch (error) {
    return errorResponse(error);
  }
}
