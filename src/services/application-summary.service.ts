import type {
  ApplicationSummaryData,
  StageSummaryItem,
} from "@/app/recruiter/applications/[id]/_types";
import { AppError } from "@/lib/errors";
import { roundScore } from "@/lib/scoring";
import { findApplicationSummaryForRecruiter } from "@/repositories/application-summary.repo";
import { findAuditLogsByApplicationId } from "@/repositories/audit-log.repo";
import { formatAuditLogItem } from "@/services/audit.service";

export async function getRecruiterApplicationSummary(
  applicationId: string,
  recruiterId: string,
): Promise<ApplicationSummaryData> {
  const application = await findApplicationSummaryForRecruiter(applicationId);

  if (!application) {
    throw new AppError(404, "NOT_FOUND", "Lamaran tidak ditemukan");
  }

  if (application.challenge.recruiterId !== recruiterId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Lamaran ini bukan milik tantangan Anda",
    );
  }

  const auditLogsRaw = await findAuditLogsByApplicationId(application.id);

  const progressMap = new Map(
    application.stageProgresses.map((progress) => [progress.stageId, progress]),
  );
  const submissionMap = new Map(
    application.submissions.map((submission) => [submission.stageId, submission]),
  );

  const stages: StageSummaryItem[] = application.challenge.stages.map(
    (stage) => {
      const progress = progressMap.get(stage.id) ?? null;
      const submission = submissionMap.get(stage.id) ?? null;
      const assessment = submission?.assessment ?? null;
      const scoreMap = new Map(
        (assessment?.scores ?? []).map((item) => [item.criterionId, item]),
      );

      return {
        id: stage.id,
        name: stage.name,
        order: stage.order,
        passThreshold: roundScore(Number(stage.passThreshold)),
        isRubricLocked: stage.isRubricLocked,
        isCurrentStage: stage.id === application.currentStageId,
        isUnlocked: progress !== null,
        progressStatus: progress?.status ?? null,
        submission: submission
          ? {
              id: submission.id,
              repositoryUrl: submission.repositoryUrl,
              summary: submission.summary,
              submittedAt: submission.submittedAt.toISOString(),
            }
          : null,
        assessment: assessment
          ? {
              id: assessment.id,
              totalScore: roundScore(Number(assessment.totalScore)),
              passed: assessment.passed,
              decisionReason: assessment.decisionReason,
              qualitativeFeedback: assessment.qualitativeFeedback,
              notes: assessment.notes,
              assessedAt: assessment.assessedAt.toISOString(),
              criteriaScores: stage.criteria.map((criterion) => {
                const entry = scoreMap.get(criterion.id);
                const score = entry?.score ?? 0;
                return {
                  criterionId: criterion.id,
                  criterionName: criterion.name,
                  weight: criterion.weight,
                  minScore: criterion.minScore,
                  maxScore: criterion.maxScore,
                  score,
                  belowMinimum: score < criterion.minScore,
                  qualitativeFeedback: entry?.qualitativeFeedback ?? null,
                };
              }),
            }
          : null,
      };
    },
  );

  return {
    applicationId: application.id,
    status: application.status,
    currentStageId: application.currentStageId,
    candidate: application.candidate,
    challenge: {
      id: application.challenge.id,
      title: application.challenge.title,
      position: application.challenge.position,
    },
    stages,
    auditLogs: auditLogsRaw.map(formatAuditLogItem),
  };
}