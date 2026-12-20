/**
 * Pure functions Milestone 2 untuk perhitungan skor berbobot dan keputusan tahap.
 * Tidak boleh mengimpor Prisma, Request/Response, atau modul I/O apa pun.
 *
 * Rumus skor:
 *   total_score = round(SUM(weight_i * score_i / maxScore_i), 2)
 * dengan maxScore default 5 (skala nilai 1..5).
 *
 * Syarat lulus tahap:
 *   totalScore >= passThreshold DAN setiap score_i >= minScore_i.
 */

export interface ScoringCriterion {
  id: string;
  name: string;
  weight: number;
  minScore: number;
  maxScore?: number;
}

export interface CriterionScoreInput {
  criterionId: string;
  score: number;
}

export type ScoresInput =
  | ReadonlyArray<CriterionScoreInput>
  | Readonly<Record<string, number>>;

export interface FailedCriterionDetail {
  criterionId: string;
  criterionName: string;
  score: number;
  minScore: number;
}

export type StageDecisionOutcome = "ADVANCE" | "ACCEPTED" | "REJECTED";

export interface StageDecisionInput {
  stageName: string;
  criteria: ReadonlyArray<ScoringCriterion>;
  scores: ScoresInput;
  passThreshold: number;
  isFinalStage: boolean;
  nextStageName?: string | null;
}

export interface StageDecisionResult {
  totalScore: number;
  passed: boolean;
  outcome: StageDecisionOutcome;
  thresholdMet: boolean;
  minimumScoreMet: boolean;
  failedCriteria: FailedCriterionDetail[];
  decisionReason: string;
}

/** Pembulatan skor ke 2 angka di belakang koma. */
export function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

function toScoreMap(scores: ScoresInput): Map<string, number> {
  if (Array.isArray(scores)) {
    const list = scores as ReadonlyArray<CriterionScoreInput>;
    return new Map(list.map((item) => [item.criterionId, item.score]));
  }

  return new Map(Object.entries(scores as Readonly<Record<string, number>>));
}

/**
 * Menghitung skor akhir berbobot skala 0..100 lalu membulatkannya ke 2 desimal.
 * Skor tiap kriteria wajib tersedia; error dilempar agar pemanggil tidak
 * diam-diam menghitung skor dengan nilai kosong.
 */
export function calculateWeightedScore(
  criteria: ReadonlyArray<ScoringCriterion>,
  scores: ScoresInput,
): number {
  const scoreMap = toScoreMap(scores);

  const total = criteria.reduce((sum, criterion) => {
    const score = scoreMap.get(criterion.id);
    if (score === undefined) {
      throw new Error(`Skor untuk kriteria "${criterion.name}" belum diisi`);
    }

    const maxScore = criterion.maxScore && criterion.maxScore > 0 ? criterion.maxScore : 5;
    return sum + criterion.weight * (score / maxScore);
  }, 0);

  return roundScore(total);
}

function formatScore(value: number): string {
  return String(roundScore(value));
}

/**
 * Mengevaluasi kelulusan satu tahap dan menghasilkan alasan keputusan
 * yang siap disimpan ke Assessment.decisionReason / AuditLog.reason.
 */
export function evaluateStageDecision(input: StageDecisionInput): StageDecisionResult {
  const totalScore = calculateWeightedScore(input.criteria, input.scores);
  const scoreMap = toScoreMap(input.scores);

  const thresholdMet = totalScore >= input.passThreshold;

  const failedCriteria: FailedCriterionDetail[] = input.criteria
    .map((criterion) => ({
      criterionId: criterion.id,
      criterionName: criterion.name,
      score: scoreMap.get(criterion.id) ?? 0,
      minScore: criterion.minScore,
    }))
    .filter((item) => item.score < item.minScore);

  const minimumScoreMet = failedCriteria.length === 0;
  const passed = thresholdMet && minimumScoreMet;

  const scoreText = formatScore(totalScore);
  const thresholdText = formatScore(input.passThreshold);

  if (passed) {
    if (input.isFinalStage) {
      return {
        totalScore,
        passed: true,
        outcome: "ACCEPTED",
        thresholdMet: true,
        minimumScoreMet: true,
        failedCriteria: [],
        decisionReason: `Lulus tahap akhir ${input.stageName} (skor ${scoreText} >= ambang ${thresholdText}); lamaran DITERIMA.`,
      };
    }

    const nextStageName = input.nextStageName?.trim();
    if (!nextStageName) {
      throw new Error("nextStageName wajib diisi untuk tahap yang belum final");
    }

    return {
      totalScore,
      passed: true,
      outcome: "ADVANCE",
      thresholdMet: true,
      minimumScoreMet: true,
      failedCriteria: [],
      decisionReason: `Lulus tahap ${input.stageName} (skor ${scoreText} >= ambang ${thresholdText}, seluruh dimensi memenuhi minimum); lanjut ke ${nextStageName}.`,
    };
  }

  const causes: string[] = [];
  if (!thresholdMet) {
    causes.push(`skor total ${scoreText} di bawah ambang ${thresholdText}`);
  }
  if (!minimumScoreMet) {
    const details = failedCriteria
      .map(
        (item) =>
          `${item.criterionName} (nilai ${item.score} < minimum ${item.minScore})`,
      )
      .join(", ");
    causes.push(`dimensi berikut di bawah nilai minimum: ${details}`);
  }

  return {
    totalScore,
    passed: false,
    outcome: "REJECTED",
    thresholdMet,
    minimumScoreMet,
    failedCriteria,
    decisionReason: `Gugur pada tahap ${input.stageName}: ${causes.join(" dan ")}.`,
  };
}
