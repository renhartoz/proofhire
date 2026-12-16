import { AppError, type ErrorDetail } from "@/lib/errors";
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
}

export interface AssessmentResult {
  id: string;
  submissionId: string;
  recruiterId: string;
  totalScore: number;
  notes: string | null;
  assessedAt: string;
  scores: AssessmentScoreResult[];
}

function roundTwoDecimals(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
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

  // Cek kepemilikan: hanya recruiter pembuat tantangan yang berhak menilai
  if (submission.application.challenge.recruiterId !== recruiterId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Anda tidak berhak menilai karya pada tantangan milik recruiter lain",
    );
  }

  // Cek apakah kiriman sudah pernah dinilai sebelumnya
  if (submission.assessment || submission.application.status === "ASSESSED") {
    throw new AppError(409, "CONFLICT", "Kiriman karya ini sudah pernah dinilai");
  }

  const stageCriteria = submission.stage.criteria;
  if (stageCriteria.length === 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Rubrik penilaian untuk tahap ini belum memiliki kriteria",
    );
  }

  // Pastikan seluruh kriteria tahap 1 dinilai dan tidak ada ID kriteria asing
  const criteriaMap = new Map(stageCriteria.map((c) => [c.id, c]));
  const submittedScoreMap = new Map(
    input.scores.map((s) => [s.criterionId, s.score]),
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

  // Hitung skor akhir berbobot skala 0..100: round(SUM(weight * score / 5), 2)
  const rawTotal = stageCriteria.reduce((acc, criterion) => {
    const score = submittedScoreMap.get(criterion.id) ?? 0;
    const maxScore = criterion.maxScore > 0 ? criterion.maxScore : 5;
    return acc + (criterion.weight * score) / maxScore;
  }, 0);

  const totalScore = roundTwoDecimals(rawTotal);

  try {
    const created = await createAssessmentWithTransaction({
      submissionId: submission.id,
      applicationId: submission.applicationId,
      recruiterId,
      totalScore,
      notes: input.notes && input.notes.length > 0 ? input.notes : null,
      scores: stageCriteria.map((criterion) => ({
        criterionId: criterion.id,
        score: submittedScoreMap.get(criterion.id) ?? 1,
      })),
    });

    return {
      id: created.id,
      submissionId: created.submissionId,
      recruiterId: created.recruiterId,
      totalScore: roundTwoDecimals(Number(created.totalScore)),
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
          weightedContribution: roundTwoDecimals(
            (s.criterion.weight * s.score) / maxScore,
          ),
        };
      }),
    };
  } catch (error: unknown) {
    if (isPrismaUniqueConstraintError(error)) {
      throw new AppError(409, "CONFLICT", "Kiriman karya ini sudah pernah dinilai");
    }
    throw error;
  }
}