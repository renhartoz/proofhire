import { prisma } from "@/lib/prisma";

export async function findRecruiterDisplayName(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
}

export async function findApplicationSummaryForRecruiter(
  applicationId: string,
) {
  return prisma.application.findUnique({
    where: { id: applicationId },
    select: {
      id: true,
      status: true,
      currentStageId: true,
      createdAt: true,
      updatedAt: true,
      candidate: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      challenge: {
        select: {
          id: true,
          title: true,
          position: true,
          recruiterId: true,
          stages: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              name: true,
              order: true,
              passThreshold: true,
              isRubricLocked: true,
              criteria: {
                orderBy: [{ weight: "desc" }, { name: "asc" }],
                select: {
                  id: true,
                  name: true,
                  weight: true,
                  minScore: true,
                  maxScore: true,
                },
              },
            },
          },
        },
      },
      stageProgresses: {
        select: {
          id: true,
          stageId: true,
          status: true,
          unlockedAt: true,
          updatedAt: true,
        },
      },
      submissions: {
        select: {
          id: true,
          stageId: true,
          repositoryUrl: true,
          summary: true,
          submittedAt: true,
          assessment: {
            select: {
              id: true,
              totalScore: true,
              passed: true,
              decisionReason: true,
              qualitativeFeedback: true,
              notes: true,
              assessedAt: true,
              scores: {
                select: {
                  id: true,
                  criterionId: true,
                  score: true,
                  qualitativeFeedback: true,
                },
              },
            },
          },
        },
      },
    },
  });
}