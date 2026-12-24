import { assertApplicationCandidate } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { findProgressData } from "@/repositories/application-stage.repo";
import {
  buildProgressView,
  type ProgressViewAssessmentInput,
  type ProgressViewResult,
} from "@/services/progress-view";

/**
 * Service Progress Tracker Kandidat (Milestone 2 Fitur 2).
 * Dilarang mengimpor Request / Response di layer ini.
 */
export async function getCandidateProgress(params: {
  applicationId: string;
  candidateId: string;
}): Promise<ProgressViewResult> {
  await assertApplicationCandidate(params.applicationId, params.candidateId);

  const data = await findProgressData(params.applicationId);
  if (!data) {
    throw new AppError(404, "NOT_FOUND", "Lamaran tidak ditemukan");
  }

  const assessments: ProgressViewAssessmentInput[] = [];
  for (const submission of data.submissions) {
    if (!submission.assessment) {
      continue;
    }

    assessments.push({
      stageId: submission.stageId,
      passed: submission.assessment.passed,
      scores: submission.assessment.scores.map((item) => ({
        dimension: item.criterion.name,
        score: item.score,
      })),
    });
  }

  return buildProgressView({
    application: {
      id: data.id,
      status: data.status,
      currentStageId: data.currentStageId,
    },
    stages: data.challenge.stages,
    stageProgresses: data.stageProgresses,
    submissions: data.submissions.map((submission) => ({
      stageId: submission.stageId,
      submittedAt: submission.submittedAt,
    })),
    assessments,
  });
}
