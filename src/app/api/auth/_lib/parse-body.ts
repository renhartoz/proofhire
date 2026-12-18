import { AppError } from "@/lib/errors";

const INVALID_JSON_MESSAGE = "Body request harus berupa JSON yang valid";

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", INVALID_JSON_MESSAGE, [
      { field: "body", message: INVALID_JSON_MESSAGE },
    ]);
  }
}
