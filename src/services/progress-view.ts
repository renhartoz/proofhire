/**
 * Fungsi murni untuk menyusun tampilan Progress Tracker & Umpan Balik Kandidat.
 * Dilarang mengimpor Prisma, Request/Response, atau modul I/O apa pun.
 *
 * Keamanan: output TIDAK boleh memuat angka skor mentah, totalScore, weight,
 * passThreshold, minScore, notes, maupun decisionReason.
 */

export type ProgressApplicationStatus = "BERJALAN" | "GUGUR" | "DITERIMA";
export type StageProgressStatusValue = "BELUM_KIRIM" | "MENUNGGU_PENILAIAN" | "DINILAI";
export type ProgressStageLabel = "SELESAI" | "AKTIF" | "TERKUNCI";
export type StageAssessmentResult = "LOLOS" | "TIDAK_LOLOS";
export type FeedbackLevel =
  | "Sangat baik"
  | "Baik"
  | "Cukup"
  | "Kurang"
  | "Sangat kurang";

export interface ProgressViewStageInput {
  id: string;
  order: number;
  name: string;
  instructions: string;
}

export interface ProgressViewStageProgressInput {
  stageId: string;
  status: StageProgressStatusValue;
}

export interface ProgressViewSubmissionInput {
  stageId: string;
  submittedAt: Date | string;
}

export interface ProgressViewAssessmentScoreInput {
  dimension: string;
  score: number;
}

export interface ProgressViewAssessmentInput {
  stageId: string;
  passed: boolean;
  scores: ReadonlyArray<ProgressViewAssessmentScoreInput>;
}

export interface BuildProgressViewInput {
  application: {
    id: string;
    status: ProgressApplicationStatus;
    currentStageId: string;
  };
  stages: ReadonlyArray<ProgressViewStageInput>;
  stageProgresses: ReadonlyArray<ProgressViewStageProgressInput>;
  submissions: ReadonlyArray<ProgressViewSubmissionInput>;
  assessments: ReadonlyArray<ProgressViewAssessmentInput>;
}

export interface ProgressFeedbackItem {
  dimension: string;
  level: FeedbackLevel;
}

export interface ProgressStageItem {
  id: string;
  order: number;
  name: string;
  label: ProgressStageLabel;
  progress: StageProgressStatusValue | null;
  result: StageAssessmentResult | null;
  submittedAt: string | null;
  notContinued: boolean;
  feedback: ProgressFeedbackItem[] | null;
}

export interface ProgressViewResult {
  application: {
    id: string;
    status: ProgressApplicationStatus;
  };
  position: {
    current: number;
    total: number;
  };
  activeStage: {
    id: string;
    order: number;
    name: string;
    instructions: string;
    canSubmit: boolean;
  };
  stages: ProgressStageItem[];
}

export function feedbackLevelFromScore(score: number): FeedbackLevel {
  if (score >= 5) return "Sangat baik";
  if (score === 4) return "Baik";
  if (score === 3) return "Cukup";
  if (score === 2) return "Kurang";
  return "Sangat kurang";
}

function toIsoTimestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function resolveStageLabel(
  stageOrder: number,
  activeOrder: number,
  applicationStatus: ProgressApplicationStatus,
): ProgressStageLabel {
  if (applicationStatus === "DITERIMA") {
    return "SELESAI";
  }

  if (stageOrder < activeOrder) {
    return "SELESAI";
  }

  if (stageOrder === activeOrder) {
    return applicationStatus === "GUGUR" ? "SELESAI" : "AKTIF";
  }

  return "TERKUNCI";
}

export function buildProgressView(input: BuildProgressViewInput): ProgressViewResult {
  const orderedStages = [...input.stages].sort((a, b) => a.order - b.order);
  const currentStage = orderedStages.find(
    (stage) => stage.id === input.application.currentStageId,
  );

  if (!currentStage) {
    throw new Error("Tahap aktif lamaran tidak ditemukan pada daftar tahap tantangan");
  }

  const progressMap = new Map<string, StageProgressStatusValue>();
  for (const item of input.stageProgresses) {
    progressMap.set(item.stageId, item.status);
  }

  const submissionMap = new Map<string, string>();
  for (const item of input.submissions) {
    submissionMap.set(item.stageId, toIsoTimestamp(item.submittedAt));
  }

  const assessmentMap = new Map<string, ProgressViewAssessmentInput>();
  for (const item of input.assessments) {
    assessmentMap.set(item.stageId, item);
  }

  const activeProgress = progressMap.get(currentStage.id) ?? null;
  const canSubmit =
    input.application.status === "BERJALAN" && activeProgress === "BELUM_KIRIM";

  const stages: ProgressStageItem[] = orderedStages.map((stage) => {
    const progress = progressMap.get(stage.id) ?? null;
    const submittedAt = submissionMap.get(stage.id) ?? null;
    const assessment = assessmentMap.get(stage.id) ?? null;

    const label = resolveStageLabel(
      stage.order,
      currentStage.order,
      input.application.status,
    );
    const notContinued =
      input.application.status === "GUGUR" && stage.order > currentStage.order;

    const result: StageAssessmentResult | null = assessment
      ? assessment.passed
        ? "LOLOS"
        : "TIDAK_LOLOS"
      : null;

    const feedback: ProgressFeedbackItem[] | null =
      progress === "DINILAI" && assessment
        ? assessment.scores.map((s) => ({
            dimension: s.dimension,
            level: feedbackLevelFromScore(s.score),
          }))
        : null;

    return {
      id: stage.id,
      order: stage.order,
      name: stage.name,
      label,
      progress,
      result,
      submittedAt,
      notContinued,
      feedback,
    };
  });

  return {
    application: {
      id: input.application.id,
      status: input.application.status,
    },
    position: {
      current: currentStage.order,
      total: orderedStages.length,
    },
    activeStage: {
      id: currentStage.id,
      order: currentStage.order,
      name: currentStage.name,
      instructions: currentStage.instructions,
      canSubmit,
    },
    stages,
  };
}
