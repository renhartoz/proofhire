import { z } from "zod";
import type { ErrorDetail } from "@/lib/errors";

/**
 * Bagian 2 — Tantangan & Rubrik
 * Validasi bentuk input menggunakan Zod v4 untuk API #4 dan #6.
 */

export const challengeIdSchema = z.uuid("Format ID tantangan tidak valid");

export const criterionInputSchema = z.object({
  name: z
    .string({ error: "Nama kriteria wajib diisi" })
    .trim()
    .min(2, "Nama kriteria minimal 2 karakter")
    .max(100, "Nama kriteria maksimal 100 karakter"),
  description: z
    .string()
    .trim()
    .max(500, "Deskripsi kriteria maksimal 500 karakter")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  weight: z
    .number({ error: "Bobot kriteria harus berupa angka" })
    .int("Bobot kriteria harus berupa bilangan bulat")
    .min(1, "Bobot kriteria minimal 1%")
    .max(100, "Bobot kriteria maksimal 100%"),
});

export const stageInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama tahap minimal 2 karakter")
    .max(100, "Nama tahap maksimal 100 karakter")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : "Tahap 1")),
  instructions: z
    .string({ error: "Instruksi tugas wajib diisi" })
    .trim()
    .min(10, "Instruksi tugas minimal 10 karakter")
    .max(5000, "Instruksi tugas maksimal 5000 karakter"),
});

export const createChallengeSchema = z
  .object({
    title: z
      .string({ error: "Judul tantangan wajib diisi" })
      .trim()
      .min(3, "Judul tantangan minimal 3 karakter")
      .max(150, "Judul tantangan maksimal 150 karakter"),
    position: z
      .string({ error: "Posisi yang dituju wajib diisi" })
      .trim()
      .min(2, "Posisi minimal 2 karakter")
      .max(100, "Posisi maksimal 100 karakter"),
    description: z
      .string({ error: "Deskripsi tantangan wajib diisi" })
      .trim()
      .min(10, "Deskripsi tantangan minimal 10 karakter")
      .max(5000, "Deskripsi tantangan maksimal 5000 karakter"),
    stage: stageInputSchema,
    criteria: z
      .array(criterionInputSchema, { error: "Daftar kriteria wajib berupa array" })
      .min(1, "Minimal harus terdapat 1 kriteria penilaian"),
  })
  .superRefine((data, ctx) => {
    const totalWeight = data.criteria.reduce((sum, item) => sum + item.weight, 0);

    if (totalWeight !== 100) {
      ctx.addIssue({
        code: "custom",
        path: ["criteria"],
        message: `Total bobot seluruh kriteria harus tepat 100% (saat ini ${totalWeight}%)`,
      });
    }
  });

export type CreateChallengeInput = z.infer<typeof createChallengeSchema>;
export type CriterionInput = z.infer<typeof criterionInputSchema>;

export function formatZodErrors(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));
}