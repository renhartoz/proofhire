import {string, z} from "zod";

// validasi parameter router

export const submissionIdParamSchema  = z.object({
    id: z.string().uuid("ID kiriman karya tidak validd")
});

/**
 * Validasi body opsional untuk `POST /api/submissions/[id]/ai-summary`.
 * - `regenerate`: jika true, paksa buat ulang ringkasan meski cache DB sudah ada.
 * - `simulateFailure`: jika true, paksa masuk jalur fallback (untuk uji/demo tanpa redeploy).
 */
export const generateAiSummaryBodySchema = z.object({
    regenerate: z
    .boolean ({error: "Field regenerate harus berupa boolean"})
    .optional()
    .default(false),
    simulateFailure : z
    .boolean({error : "Field simulate harus berisi boolean"})
    .optional()
    .default(false),
});

/**
 * Helper untuk membersihkan array teks hasil keluaran LLM:
 * trim spasi, buang string kosong, hapus duplikat, dan batasi maks 15 item.
 */

const summaryItemListSchema = z
    .array(z.string())
    .transform((items) => 
        Array.from(
            new Set(
                items 
                    .map((item) => item.trim())
                    .filter((item)=>item.length > 0)
            ),
         ).slice(0,15),
    );

/**
 * Skema validasi output JSON dari Gemini agar struktur selalu konsisten
 * sebelum disimpan ke tabel `ai_summaries`.
 */
export const llmSummaryOutputSchema = z
    .object({
        mentionedStack : summaryItemListSchema,
        claimedFeatures : summaryItemListSchema,
        manualVerificationItems : summaryItemListSchema,
    })
    .refine(
        (data) => 
            data.mentionedStack.length > 0 ||
        data.claimedFeatures.length > 0 ||
        data.manualVerificationItems.length > 0 ,
        {
            message : "Hasil ringkasan AI tidak boleh seluruhnya kosong"
        },
    );

export type GenerateAiSummaryBody = z.infer<typeof generateAiSummaryBodySchema>;
export type LlmSummaryOutput = z.infer<typeof llmSummaryOutputSchema>;