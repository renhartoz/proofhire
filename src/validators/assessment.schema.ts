import { z } from "zod";

export const submissionIdParamSchema = z.object({
  id: z.string().uuid("ID kiriman karya tidak valid"),
});

export const applicationIdParamSchema = z.object({
  id: z.string().uuid("ID lamaran tidak valid"),
});

export const criterionScoreInputSchema = z.object({
  criterionId: z.string().uuid("ID kriteria tidak valid"),
  score: z
    .number({ error: "Nilai kriteria wajib berupa angka" })
    .int("Nilai kriteria harus berupa bilangan bulat")
    .min(1, "Nilai minimal adalah 1")
    .max(5, "Nilai maksimal adalah 5"),
  qualitativeFeedback: z
    .string()
    .trim()
    .max(1000, "Umpan balik kualitatif maksimal 1000 karakter")
    .nullable()
    .optional(),
});

export const createAssessmentSchema = z
  .object({
    scores: z
      .array(criterionScoreInputSchema, {
        error: "Daftar nilai kriteria wajib diisi",
      })
      .min(1, "Minimal satu kriteria harus dinilai"),
    qualitativeFeedback: z
      .string()
      .trim()
      .max(2000, "Ringkasan umpan balik kualitatif maksimal 2000 karakter")
      .nullable()
      .optional(),
    notes: z
      .string()
      .trim()
      .max(2000, "Catatan penilaian maksimal 2000 karakter")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.scores.forEach((item, index) => {
      if (seen.has(item.criterionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["scores", index, "criterionId"],
          message: "Kriteria yang sama tidak boleh dinilai lebih dari satu kali",
        });
      }
      seen.add(item.criterionId);
    });
  });

export const reactivateApplicationSchema = z.object({
  reason: z
    .string({ error: "Alasan reaktivasi wajib diisi" })
    .trim()
    .min(5, "Alasan reaktivasi minimal 5 karakter")
    .max(1000, "Alasan reaktivasi maksimal 1000 karakter"),
});

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;
export type ReactivateApplicationInput = z.infer<
  typeof reactivateApplicationSchema
>;