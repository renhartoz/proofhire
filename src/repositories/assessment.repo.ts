import { StageProgressStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export interface CreateAssessmentRecordInput {
  submissionId: string;
  applicationId: string;
  stageId: string;
  recruiterId: string;
  totalScore: number;
  passed: boolean;
  decisionReason: string;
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
          currentStageId: true,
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
          passThreshold: true,
          criteria: {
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
        passed: input.passed,
        decisionReason: input.decisionReason,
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
                minScore: true,
                maxScore: true,
              },
            },
          },
        },
      },
    });

    await tx.applicationStage.update({
      where: {
        applicationId_stageId: {
          applicationId: input.applicationId,
          stageId: input.stageId,
        },
      },
      data: { status: StageProgressStatus.DINILAI },
    });

    return assessment;
  });
}