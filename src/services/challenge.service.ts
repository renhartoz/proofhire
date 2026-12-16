import { assertChallengeOwner, type AuthUser } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import * as challengeRepo from "@/repositories/challenge.repo";
import type { CreateChallengeInput } from "@/validators/challenge.schema";

/**
 * Bagian 2 — Challenge Service
 * Aturan bisnis & pemisahan data berdasarkan role (RECRUITER vs CANDIDATE).
 * Tidak mengimpor Request/Response.
 */

function validateCriteriaBusinessRules(criteria: CreateChallengeInput["criteria"]): void {
  if (criteria.length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Minimal harus terdapat 1 kriteria penilaian", [
      { field: "criteria", message: "Daftar kriteria tidak boleh kosong" },
    ]);
  }

  const totalWeight = criteria.reduce((sum, item) => sum + item.weight, 0);

  if (totalWeight !== 100) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Total bobot rubrik wajib tepat 100% (saat ini ${totalWeight}%)`,
      [
        {
          field: "criteria",
          message: `Total bobot seluruh kriteria harus tepat 100% (saat ini ${totalWeight}%)`,
        },
      ],
    );
  }
}

export async function createChallenge(user: AuthUser, input: CreateChallengeInput) {
  if (user.role !== "RECRUITER") {
    throw new AppError(403, "FORBIDDEN", "Hanya recruiter yang dapat membuat tantangan");
  }

  validateCriteriaBusinessRules(input.criteria);

  return challengeRepo.createChallengeWithStageAndCriteria(user.id, input);
}

export async function listChallenges(user: AuthUser) {
  if (user.role === "RECRUITER") {
    const challenges = await challengeRepo.findChallengesByRecruiter(user.id);

    return challenges.map(({ _count, ...challenge }) => ({
      ...challenge,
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

export async function getChallengeDetail(user: AuthUser, challengeId: string) {
  if (user.role === "RECRUITER") {
    await assertChallengeOwner(challengeId, user.id);

    const challenge = await challengeRepo.findChallengeDetailForRecruiter(challengeId);
    if (!challenge) {
      throw new AppError(404, "NOT_FOUND", "Tantangan tidak ditemukan");
    }

    return {
      ...challenge,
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