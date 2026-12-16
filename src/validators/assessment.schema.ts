import { z } from "zod";

export const submissionIdParamSchema = z.object({
  id: z.string().uuid("ID kiriman karya tidak valid"),
});

export const criterionScoreInputSchema = z.object({
  criterionId: z.string().uuid("ID kriteria tidak valid"),
  score: z
    .number({ error: "Nilai kriteria wajib berupa angka" })
    .int("Nilai kriteria harus berupa bilangan bulat")
    .min(1, "Nilai minimal adalah 1")
    .max(5, "Nilai maksimal adalah 5"),
});

export const createAssessmentSchema = z
  .object({
    scores: z
      .array(criterionScoreInputSchema, {
        error: "Daftar nilai kriteria wajib diisi",
      })
      .min(1, "Minimal satu kriteria harus dinilai"),
    notes: z
      .string()
      .trim()
      .max(2000, "Catatan penilaian maksimal 2000 karakter")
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

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;