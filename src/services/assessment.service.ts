import { ApplicationStatus } from "@/generated/prisma/enums";
import { AppError, type ErrorDetail } from "@/lib/errors";
import {
  evaluateStageDecision,
  roundScore,
  type StageDecisionOutcome,
} from "@/lib/scoring";
import {
  createAssessmentWithTransaction,
  findSubmissionForAssessment,
} from "@/repositories/assessment.repo";
import type { CreateAssessmentInput } from "@/validators/assessment.schema";

export interface AssessmentScoreResult {
  id: string;
  criterionId: string;
  criterionName: string;
  weight: number;
  maxScore: number;
  score: number;
  weightedContribution: number;
  qualitativeFeedback: string | null;
}

export interface AssessmentStageRef {
  id: string;
  name: string;
  order: number;
}

export interface AssessmentResult {
  id: string;
  submissionId: string;
  stageId: string;
  stageName: string;
  recruiterId: string;
  totalScore: number;
  passed: boolean;
  outcome: StageDecisionOutcome;
  applicationStatus: ApplicationStatus;
  nextStage: AssessmentStageRef | null;
  decisionReason: string;
  qualitativeFeedback: string | null;
  notes: string | null;
  assessedAt: string;
  scores: AssessmentScoreResult[];
}

function normalizeOptionalText(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isPrismaUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function submitSubmissionAssessment(
  submissionId: string,
  recruiterId: string,
  input: CreateAssessmentInput,
): Promise<AssessmentResult> {
  const submission = await findSubmissionForAssessment(submissionId);

  if (!submission) {
    throw new AppError(404, "NOT_FOUND", "Kiriman karya tidak ditemukan");
  }

  // Cek kepemilikan dalam satu query (selaras dengan assertSubmissionRecruiter)
  if (submission.application.challenge.recruiterId !== recruiterId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Anda tidak berhak menilai karya pada tantangan milik recruiter lain",
    );
  }

  if (submission.assessment) {
    throw new AppError(
      409,
      "ALREADY_ASSESSED",
      "Kiriman karya ini sudah pernah dinilai",
    );
  }

  if (submission.application.status !== ApplicationStatus.BERJALAN) {
    throw new AppError(
      400,
      "INVALID_STATUS_TRANSITION",
      "Lamaran tidak sedang berjalan sehingga tidak dapat dinilai",
    );
  }

  if (submission.stageId !== submission.application.currentStageId) {
    throw new AppError(
      400,
      "STAGE_NOT_ACTIVE",
      "Kiriman ini bukan berada pada tahap aktif lamaran",
    );
  }

  const stageCriteria = submission.stage.criteria;
  if (stageCriteria.length === 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Rubrik penilaian untuk tahap ini belum memiliki kriteria",
    );
  }

  const criteriaMap = new Map(stageCriteria.map((c) => [c.id, c]));
  const submittedScoreMap = new Map(
    input.scores.map((s) => [s.criterionId, s]),
  );

  const details: ErrorDetail[] = [];

  for (const item of input.scores) {
    if (!criteriaMap.has(item.criterionId)) {
      details.push({
        field: "scores",
        message: `Kriteria dengan ID ${item.criterionId} tidak termasuk dalam rubrik tahap ini`,
      });
    }
  }

  for (const criterion of stageCriteria) {
    if (!submittedScoreMap.has(criterion.id)) {
      details.push({
        field: "scores",
        message: `Nilai untuk kriteria "${criterion.name}" wajib diisi`,
      });
    }
  }

  if (details.length > 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Semua kriteria pada rubrik wajib diisi dengan lengkap dan valid",
      details,
    );
  }

  const nextStage =
    submission.application.challenge.stages.find(
      (stage) => stage.order > submission.stage.order,
    ) ?? null;

  const isFinalStage = nextStage === null;
  const passThreshold = Number(submission.stage.passThreshold);

  const decision = evaluateStageDecision({
    stageName: submission.stage.name,
    criteria: stageCriteria.map((criterion) => ({
      id: criterion.id,
      name: criterion.name,
      weight: criterion.weight,
      minScore: criterion.minScore,
      maxScore: criterion.maxScore,
    })),
    scores: input.scores.map((item) => ({
      criterionId: item.criterionId,
      score: item.score,
    })),
    passThreshold,
    isFinalStage,
    nextStageName: nextStage?.name ?? null,
  });

  const assessmentLogReason = isFinalStage
    ? `Penilaian tahap akhir ${submission.stage.name} disimpan (skor ${decision.totalScore}, ambang ${roundScore(passThreshold)}).`
    : `Penilaian tahap ${submission.stage.name} disimpan (skor ${decision.totalScore}, ambang ${roundScore(passThreshold)}).`;

  try {
    const { assessment: created, applicationStatus } =
      await createAssessmentWithTransaction({
        submissionId: submission.id,
        applicationId: submission.applicationId,
        stageId: submission.stageId,
        recruiterId,
        totalScore: decision.totalScore,
        passed: decision.passed,
        outcome: decision.outcome,
        nextStageId: nextStage?.id ?? null,
        decisionReason: decision.decisionReason,
        assessmentLogReason,
        qualitativeFeedback: normalizeOptionalText(input.qualitativeFeedback),
        notes: normalizeOptionalText(input.notes),
        scores: stageCriteria.map((criterion) => {
          const item = submittedScoreMap.get(criterion.id);
          return {
            criterionId: criterion.id,
            score: item?.score ?? 1,
            qualitativeFeedback: normalizeOptionalText(
              item?.qualitativeFeedback,
            ),
          };
        }),
      });

    return {
      id: created.id,
      submissionId: created.submissionId,
      stageId: submission.stageId,
      stageName: submission.stage.name,
      recruiterId: created.recruiterId,
      totalScore: roundScore(Number(created.totalScore)),
      passed: created.passed,
      outcome: decision.outcome,
      applicationStatus,
      nextStage: decision.outcome === "ADVANCE" ? nextStage : null,
      decisionReason: created.decisionReason,
      qualitativeFeedback: created.qualitativeFeedback,
      notes: created.notes,
      assessedAt: created.assessedAt.toISOString(),
      scores: created.scores.map((s) => {
        const maxScore = s.criterion.maxScore > 0 ? s.criterion.maxScore : 5;
        return {
          id: s.id,
          criterionId: s.criterionId,
          criterionName: s.criterion.name,
          weight: s.criterion.weight,
          maxScore,
          score: s.score,
          weightedContribution: roundScore(
            (s.criterion.weight * s.score) / maxScore,
          ),
          qualitativeFeedback: s.qualitativeFeedback,
        };
      }),
    };
  } catch (error: unknown) {
    if (isPrismaUniqueConstraintError(error)) {
      throw new AppError(
        409,
        "ALREADY_ASSESSED",
        "Kiriman karya ini sudah pernah dinilai",
      );
    }
    throw error;
  }
}