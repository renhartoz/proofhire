import { prisma } from "@/lib/prisma";

/**
 * Fitur 4 — AI Summary Repository
 * Khusus operasi query Prisma untuk tabel `ai_summaries`.
 * Tanpa logika HTTP, tanpa pemanggilan LLM, dan tanpa aturan bisnis.
 */

export interface UpsertAiSummaryInput{
    submissionId: string;
    mentionedStack: string[];
    claimedFeatures : string[];
    manualVerificationItems: string[];
    sourceReadmeFetched : boolean;
    modelUsed: string | null;
}

export async function findAiSummaryBySubmissionId(submissionId:string) {
    return prisma.aiSummary.findUnique({
        where : {submissionId},
    });
}

export async function upsertAiSummary(input: UpsertAiSummaryInput) {
    const generatedAt = new Date();

    return prisma.aiSummary.upsert({
        where: { submissionId : input.submissionId},
        update : {
            mentionedStack : input.mentionedStack,
            claimedFeatures :input.claimedFeatures,
            manualVerificationItems : input.manualVerificationItems,
            sourceReadmeFetched : input.sourceReadmeFetched,
            modelUsed : input.modelUsed,
            generatedAt,
        },
        create : {
            submissionId : input.submissionId,
            mentionedStack : input.mentionedStack,
            claimedFeatures : input.claimedFeatures,
            manualVerificationItems : input.manualVerificationItems,
            sourceReadmeFetched : input.sourceReadmeFetched,
            modelUsed : input.modelUsed,
            generatedAt,
        },
    });
}