import { prisma } from "@/lib/prisma";

export interface CreateAssessmentRecordInput {
  submissionId: string;
  applicationId: string;
  recruiterId: string;
  totalScore: number;
  notes: string | null;
  scores: Array<{
    criterionId: string;
    score: number;
  }>;
}

export async function findSubmissionForAssessment(submissionId: string) {
  return prisma.submission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      applicationId: true,
      stageId: true,
      repositoryUrl: true,
      summary: true,
      submittedAt: true,
      assessment: {
        select: {
          id: true,
          totalScore: true,
          assessedAt: true,
        },
      },
      application: {
        select: {
          id: true,
          status: true,
          challengeId: true,
          challenge: {
            select: {
              id: true,
              title: true,
              recruiterId: true,
            },
          },
          candidate: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      },
      stage: {
        select: {
          id: true,
          name: true,
          order: true,
          criteria: {
            select: {
              id: true,
              name: true,
              weight: true,
              maxScore: true,
            },
          },
        },
      },
    },
  });
}

export async function createAssessmentWithTransaction(
  input: CreateAssessmentRecordInput,
) {
  return prisma.$transaction(async (tx) => {
    const assessment = await tx.assessment.create({
      data: {
        submissionId: input.submissionId,
        recruiterId: input.recruiterId,
        totalScore: input.totalScore,
        notes: input.notes,
        scores: {
          create: input.scores.map((item) => ({
            criterionId: item.criterionId,
            score: item.score,
          })),
        },
      },
      include: {
        scores: {
          include: {
            criterion: {
              select: {
                id: true,
                name: true,
                weight: true,
                maxScore: true,
              },
            },
          },
        },
      },
    });

    await tx.application.update({
      where: { id: input.applicationId },
      data: { status: "ASSESSED" },
    });

    return assessment;
  });
}