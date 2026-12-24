import { assertChallengeOwner, type AuthUser } from "@/lib/auth";
import { AppError, type ErrorDetail } from "@/lib/errors";
import * as challengeRepo from "@/repositories/challenge.repo";
import type {
  CreateChallengeInput,
  UpdateStageRubricInput,
} from "@/validators/challenge.schema";

/**
 * Bagian 2 — Challenge Service
 * Aturan bisnis & pemisahan data berdasarkan role (RECRUITER vs CANDIDATE).
 * Tidak mengimpor Request/Response.
 */

function validateStageCriteriaBusinessRules(stages: CreateChallengeInput["stages"]): void {
  const details: ErrorDetail[] = [];

  if (stages.length === 0) {
    details.push({ field: "stages", message: "Daftar tahap tidak boleh kosong" });
  }

  stages.forEach((stage, index) => {
    if (stage.criteria.length === 0) {
      details.push({
        field: `stages.${index}.criteria`,
        message: `Minimal harus terdapat 1 kriteria penilaian pada tahap ${stage.name}`,
      });
      return;
    }

    const totalWeight = stage.criteria.reduce((sum, item) => sum + item.weight, 0);

    if (totalWeight !== 100) {
      details.push({
        field: `stages.${index}.criteria`,
        message: `Total bobot kriteria tahap ${stage.name} harus tepat 100% (saat ini ${totalWeight}%)`,
      });
    }
  });

  if (details.length > 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      details[0].message,
      details,
    );
  }
}

/**
 * Serialisasi tahap untuk response recruiter: Decimal passThreshold -> number.
 * criteria dan isRubricLocked tetap ikut terserialisasi.
 */
function serializeRecruiterStages<T extends { passThreshold: unknown }>(stages: T[]) {
  return stages.map((stage) => ({
    ...stage,
    passThreshold: Number(stage.passThreshold),
  }));
}

export async function createChallenge(user: AuthUser, input: CreateChallengeInput) {
  if (user.role !== "RECRUITER") {
    throw new AppError(403, "FORBIDDEN", "Hanya recruiter yang dapat membuat tantangan");
  }

  validateStageCriteriaBusinessRules(input.stages);

  const challenge = await challengeRepo.createChallengeWithStageAndCriteria(user.id, input);

  return {
    ...challenge,
    stages: serializeRecruiterStages(challenge.stages),
  };
}

export async function listChallenges(user: AuthUser) {
  if (user.role === "RECRUITER") {
    const challenges = await challengeRepo.findChallengesByRecruiter(user.id);

    return challenges.map(({ _count, stages, ...challenge }) => ({
      ...challenge,
      stages: serializeRecruiterStages(stages),
      applicationCount: _count.applications,
    }));
  }

  // Role CANDIDATE: tanpa criteria dan tanpa skor
  const challenges = await challengeRepo.findChallengesForCandidate(user.id);

  return challenges.map(({ applications, ...challenge }) => {
    const myApplication = applications[0] ?? null;

    return {
      ...challenge,
      myApplication: myApplication
        ? {
            id: myApplication.id,
            status: myApplication.status,
            createdAt: myApplication.createdAt,
            updatedAt: myApplication.updatedAt,
          }
        : null,
    };
  });
}

export async function updateStageRubric(
  user: AuthUser,
  challengeId: string,
  stageId: string,
  input: UpdateStageRubricInput,
) {
  if (user.role !== "RECRUITER") {
    throw new AppError(403, "FORBIDDEN", "Hanya recruiter yang dapat memperbarui rubrik tahap");
  }

  await assertChallengeOwner(challengeId, user.id);

  const stage = await challengeRepo.findStageForRubric(challengeId, stageId);
  if (!stage) {
    throw new AppError(404, "NOT_FOUND", "Tahap tidak ditemukan");
  }

  if (stage.isRubricLocked) {
    throw new AppError(409, "RUBRIC_LOCKED", "Rubrik tahap sudah terkunci dan tidak dapat diubah");
  }

  const totalWeight = input.criteria.reduce((sum, item) => sum + item.weight, 0);
  if (input.criteria.length === 0 || totalWeight !== 100) {
    const message =
      input.criteria.length === 0
        ? "Minimal harus terdapat 1 kriteria penilaian"
        : `Total bobot kriteria harus tepat 100% (saat ini ${totalWeight}%)`;

    throw new AppError(400, "VALIDATION_ERROR", message, [{ field: "criteria", message }]);
  }

  const updatedStage = await challengeRepo.replaceStageCriteria(
    challengeId,
    stageId,
    input.criteria,
  );

  return { stage: serializeRecruiterStages([updatedStage])[0] };
}

export async function getChallengeDetail(user: AuthUser, challengeId: string) {
  if (user.role === "RECRUITER") {
    await assertChallengeOwner(challengeId, user.id);

    const challenge = await challengeRepo.findChallengeDetailForRecruiter(challengeId);
    if (!challenge) {
      throw new AppError(404, "NOT_FOUND", "Tantangan tidak ditemukan");
    }

    return {
      ...challenge,
      stages: serializeRecruiterStages(challenge.stages),
      applications: challenge.applications.map((application) => ({
        ...application,
        submissions: application.submissions.map((submission) => ({
          ...submission,
          assessment: submission.assessment
            ? {
                ...submission.assessment,
                totalScore: Number(submission.assessment.totalScore),
              }
            : null,
        })),
      })),
    };
  }

  // Role CANDIDATE: detail + instruksi tahap 1 + lamaran miliknya saja (tanpa criteria & skor)
  const challenge = await challengeRepo.findChallengeDetailForCandidate(challengeId, user.id);
  if (!challenge) {
    throw new AppError(404, "NOT_FOUND", "Tantangan tidak ditemukan");
  }

  const { applications, ...challengeData } = challenge;
  const myApplication = applications[0] ?? null;

  return {
    ...challengeData,
    myApplication,
  };
}
