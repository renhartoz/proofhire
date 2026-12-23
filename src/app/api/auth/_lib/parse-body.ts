import type { z } from "zod";
import { AppError } from "@/lib/errors";
import { formatZodErrors } from "@/validators/auth.schema";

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

export async function parseAndValidateAuthBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  fallbackMessage: string,
): Promise<T> {
  const body = await parseJsonBody(request);
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    const details = formatZodErrors(parsed.error);
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      details[0]?.message ?? fallbackMessage,
      details,
    );
  }

  return parsed.data;
}
