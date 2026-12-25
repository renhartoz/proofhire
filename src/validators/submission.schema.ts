import { z } from "zod";
import type { ErrorDetail } from "@/lib/errors";

/**
 * Bagian 3 / M2 Fitur 2 — Validator Kirim Karya
 * Spec: docs/spec_m2.md §5.1 — Fungsi 4 (POST /api/applications/[id]/submissions)
 *
 * Aturan validasi:
 * - Menerima { repositoryUrl, summary, stageId? } (stageId opsional).
 * - Trim spasi di awal/akhir sebelum validasi panjang & format.
 * - repositoryUrl: URL absolut https://, maks 500 karakter, tanpa batasan host.
 * - summary: 20 sampai 1000 karakter.
 */

function isAbsoluteHttpsUrl(value: string): boolean {
  if (!/^https:\/\//i.test(value)) {
    return false;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export const createSubmissionSchema = z.object(
  {
    repositoryUrl: z
      .string({ error: "Tautan repositori wajib diisi" })
      .trim()
      .min(1, "Tautan repositori wajib diisi")
      .max(500, "Tautan repositori maksimal 500 karakter")
      .refine((value) => value.length === 0 || value.length > 500 || isAbsoluteHttpsUrl(value), {
        message: "Tautan repositori harus berupa URL absolut dengan protokol https://",
      }),
    summary: z
      .string({ error: "Ringkasan singkat wajib diisi" })
      .trim()
      .min(20, "Ringkasan singkat minimal 20 karakter")
      .max(1000, "Ringkasan singkat maksimal 1000 karakter"),
    stageId: z
      .string({ error: "ID tahap harus berupa string" })
      .trim()
      .min(1, "ID tahap tidak boleh kosong")
      .optional(),
  },
  { error: "Payload harus berupa objek JSON yang valid" },
);

export type CreateSubmissionInput = z.output<typeof createSubmissionSchema>;

export function formatZodErrors(issues: z.core.$ZodIssue[]): ErrorDetail[] {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.map(String).join(".") : "body",
    message: issue.message,
  }));
}
