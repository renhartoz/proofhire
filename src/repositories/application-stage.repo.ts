import { prisma } from "@/lib/prisma";

/**
 * Repository Progress Tracker Kandidat (Milestone 2 Fitur 2).
 * Pertahanan berlapis: select seminimal mungkin dan DILARANG memilih
 * totalScore, decisionReason, notes, weight, passThreshold, atau minScore.
 *
 * Catatan skema: model Criterion pada prisma/schema.prisma tidak memiliki
 * kolom createdAt, sehingga skor diurutkan secara deterministik menurut
 * criterion.id (asc).
 */
export async function findProgressData(applicationId: string) {
  return prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      status: true,
      currentStageId: true,
      challenge: {
        select: {
          stages: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              order: true,
              name: true,
              instructions: true,
            },
          },
        },
      },
      stageProgresses: {
        select: {
          stageId: true,
          status: true,
        },
      },
      submissions: {
        select: {
          stageId: true,
          submittedAt: true,
          assessment: {
            select: {
              passed: true,
              scores: {
                orderBy: {
                  criterion: {
                    id: "asc",
                  },
                },
                select: {
                  score: true,
                  criterion: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}
