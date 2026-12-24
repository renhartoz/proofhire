import { z } from "zod";
import type { ErrorDetail } from "@/lib/errors";

/**
 * Bagian 2 — Tantangan & Rubrik
 * Validasi bentuk input menggunakan Zod v4 untuk API #4 dan #6.
 */

export const challengeIdSchema = z.uuid("Format ID tantangan tidak valid");
export const stageIdSchema = z.uuid("Format ID tahap tidak valid");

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
  minScore: z
    .number({ error: "Nilai minimum kriteria harus berupa angka" })
    .int("Nilai minimum kriteria harus berupa bilangan bulat")
    .min(1, "Nilai minimum kriteria minimal 1")
    .max(5, "Nilai minimum kriteria maksimal 5"),
});

export const stageInputSchema = z.object({
  name: z
    .string({ error: "Nama tahap wajib diisi" })
    .trim()
    .min(2, "Nama tahap minimal 2 karakter")
    .max(100, "Nama tahap maksimal 100 karakter"),
  instructions: z
    .string({ error: "Instruksi tugas wajib diisi" })
    .trim()
    .min(10, "Instruksi tugas minimal 10 karakter")
    .max(5000, "Instruksi tugas maksimal 5000 karakter"),
  passThreshold: z
    .number({ error: "Ambang lulus harus berupa angka" })
    .min(0, "Ambang lulus minimal 0")
    .max(100, "Ambang lulus maksimal 100"),
  criteria: z
    .array(criterionInputSchema, { error: "Daftar kriteria wajib berupa array" })
    .min(1, "Minimal harus terdapat 1 kriteria penilaian"),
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
    stages: z
      .array(stageInputSchema, { error: "Daftar tahap wajib berupa array" })
      .min(1, "Minimal harus terdapat 1 tahap"),
  })
  .superRefine((data, ctx) => {
    data.stages.forEach((stage, index) => {
      const totalWeight = stage.criteria.reduce((sum, item) => sum + item.weight, 0);

      if (totalWeight !== 100) {
        ctx.addIssue({
          code: "custom",
          path: ["stages", index, "criteria"],
          message: `Total bobot kriteria tahap ${stage.name} harus tepat 100% (saat ini ${totalWeight}%)`,
        });
      }
    });
  });

export const updateStageRubricSchema = z
  .object({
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
        message: `Total bobot kriteria harus tepat 100% (saat ini ${totalWeight}%)`,
      });
    }
  });

export type CreateChallengeInput = z.infer<typeof createChallengeSchema>;
export type CriterionInput = z.infer<typeof criterionInputSchema>;
export type UpdateStageRubricInput = z.infer<typeof updateStageRubricSchema>;

export function formatZodErrors(error: z.ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));
}
