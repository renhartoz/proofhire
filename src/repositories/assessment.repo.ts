import type { Prisma } from "@/generated/prisma/client";
import {
  ApplicationStatus,
  AuditActionType,
  AuditActorType,
  StageProgressStatus,
} from "@/generated/prisma/enums";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { StageDecisionOutcome } from "@/lib/scoring";
import { createAuditLog } from "@/repositories/audit-log.repo";

export interface CreateAssessmentRecordInput {
  submissionId: string;
  applicationId: string;
  stageId: string;
  recruiterId: string;
  totalScore: number;
  passed: boolean;
  outcome: StageDecisionOutcome;
  nextStageId: string | null;
  decisionReason: string;
  assessmentLogReason: string;
  qualitativeFeedback: string | null;
  notes: string | null;
  scores: Array<{
    criterionId: string;
    score: number;
    qualitativeFeedback: string | null;
  }>;
}

function isPrismaRecordNotFoundError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2025"
  );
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
              stages: {
                orderBy: { order: "asc" },
                select: {
                  id: true,
                  name: true,
                  order: true,
                },
              },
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
          isRubricLocked: true,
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
    // Buat assessment lebih dulu agar double-submit bersamaan kena P2002 -> 409 ALREADY_ASSESSED
    const assessment = await tx.assessment.create({
      data: {
        submissionId: input.submissionId,
        recruiterId: input.recruiterId,
        totalScore: input.totalScore,
        passed: input.passed,
        decisionReason: input.decisionReason,
        qualitativeFeedback: input.qualitativeFeedback,
        notes: input.notes,
        scores: {
          create: input.scores.map((item) => ({
            criterionId: item.criterionId,
            score: item.score,
            qualitativeFeedback: item.qualitativeFeedback,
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

    let nextApplicationData: Prisma.ApplicationUpdateInput;
    let nextApplicationStatus: ApplicationStatus;

    if (input.outcome === "ADVANCE") {
      if (!input.nextStageId) {
        throw new Error(
          "Tahap berikutnya tidak ditemukan untuk perpindahan tahap",
        );
      }
      nextApplicationStatus = ApplicationStatus.BERJALAN;
      nextApplicationData = {
        status: ApplicationStatus.BERJALAN,
        currentStage: { connect: { id: input.nextStageId } },
      };
    } else if (input.outcome === "ACCEPTED") {
      nextApplicationStatus = ApplicationStatus.DITERIMA;
      nextApplicationData = {
        status: ApplicationStatus.DITERIMA,
      };
    } else {
      nextApplicationStatus = ApplicationStatus.GUGUR;
      nextApplicationData = {
        status: ApplicationStatus.GUGUR,
      };
    }

    // Filter atomik id + status + currentStageId untuk mencegah overwrite bersamaan
    try {
      await tx.application.update({
        where: {
          id: input.applicationId,
          status: ApplicationStatus.BERJALAN,
          currentStageId: input.stageId,
        },
        data: nextApplicationData,
      });
    } catch (error: unknown) {
      if (isPrismaRecordNotFoundError(error)) {
        throw new AppError(
          400,
          "INVALID_STATUS_TRANSITION",
          "Status lamaran atau tahap aktif sudah berubah",
        );
      }
      throw error;
    }

    // Kunci rubrik tahap secara otomatis pada penilaian pertama
    await tx.stage.update({
      where: { id: input.stageId },
      data: { isRubricLocked: true },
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

    if (input.outcome === "ADVANCE" && input.nextStageId) {
      await tx.applicationStage.upsert({
        where: {
          applicationId_stageId: {
            applicationId: input.applicationId,
            stageId: input.nextStageId,
          },
        },
        create: {
          applicationId: input.applicationId,
          stageId: input.nextStageId,
          status: StageProgressStatus.BELUM_KIRIM,
        },
        update: {},
      });
    }

    const assessedAt = assessment.assessedAt;
    const systemEventTime = new Date(assessedAt.getTime() + 1);

    // Log 1: tindakan penilaian oleh recruiter (status keseluruhan belum berubah)
    await createAuditLog(
      {
        applicationId: input.applicationId,
        actorId: input.recruiterId,
        actorType: AuditActorType.RECRUITER,
        actionType: AuditActionType.ASSESSMENT,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: ApplicationStatus.BERJALAN,
        fromStageId: input.stageId,
        toStageId: input.stageId,
        reason: input.assessmentLogReason,
        createdAt: assessedAt,
      },
      tx,
    );

    // Log 2: keputusan otomatis sistem (perpindahan tahap atau status akhir)
    await createAuditLog(
      {
        applicationId: input.applicationId,
        actorId: null,
        actorType: AuditActorType.SYSTEM,
        actionType:
          input.outcome === "ADVANCE"
            ? AuditActionType.STAGE_ADVANCE
            : AuditActionType.FINAL_DECISION,
        fromStatus: ApplicationStatus.BERJALAN,
        toStatus: nextApplicationStatus,
        fromStageId: input.stageId,
        toStageId:
          input.outcome === "ADVANCE" ? input.nextStageId : input.stageId,
        reason: input.decisionReason,
        createdAt: systemEventTime,
      },
      tx,
    );

    return {
      assessment,
      applicationStatus: nextApplicationStatus,
    };
  });
}