import { requireAuth } from "@/lib/auth";
import { AppError, errorResponse, successResponse } from "@/lib/errors";
import { getChallengeDetail } from "@/services/challenge.service";
import { challengeIdSchema } from "@/validators/challenge.schema";

/**
 * API #6 — Detail tantangan (Bagian 2)
 * GET /api/challenges/[id] — terautentikasi
 * Spec: Milestone 1 Technical Document §5
 *
 * Recruiter: assertChallengeOwner + sertakan stages/criteria/kiriman.
 * Kandidat: detail + instruksi tahap 1 saja (sembunyikan criteria & skor).
 */
export async function GET(
  request: Request,
  context: RouteContext<"/api/challenges/[id]">,
): Promise<Response> {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;

    const parsedId = challengeIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new AppError(400, "VALIDATION_ERROR", "ID tantangan tidak valid", [
        { field: "id", message: "Format ID tantangan tidak valid" },
      ]);
    }

    const challenge = await getChallengeDetail(user, parsedId.data);
    return successResponse({ challenge }, "Detail tantangan berhasil diambil", 200);
  } catch (error) {
    return errorResponse(error);
  }
}
