import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { CreateChallengeInput, CriterionInput } from "@/validators/challenge.schema";

/**
 * Bagian 2 — Challenge Repository
 * Khusus operasi query Prisma untuk challenges, stages, dan criteria.
 * Tanpa logika HTTP maupun aturan bisnis.
 */

export async function createChallengeWithStageAndCriteria(
  recruiterId: string,
  input: CreateChallengeInput,
) {
  return prisma.$transaction(async (tx) => {
    return tx.challenge.create({
      data: {
        recruiterId,
        title: input.title,
        position: input.position,
        description: input.description,
        stages: {
          create: input.stages.map((stage, index) => ({
            name: stage.name,
            instructions: stage.instructions,
            order: index + 1,
            passThreshold: stage.passThreshold,
            criteria: {
              create: stage.criteria.map((criterion) => ({
                name: criterion.name,
                description: criterion.description ?? null,
                weight: criterion.weight,
                minScore: criterion.minScore,
                maxScore: 5,
              })),
            },
          })),
        },
      },
      include: {
        recruiter: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        stages: {
          orderBy: { order: "asc" },
          include: {
            criteria: true,
          },
        },
      },
    });
  });
}

export async function findStageForRubric(challengeId: string, stageId: string) {
  return prisma.stage.findFirst({
    where: { id: stageId, challengeId },
    include: { criteria: true },
  });
}

export async function replaceStageCriteria(
  challengeId: string,
  stageId: string,
  criteria: CriterionInput[],
) {
  return prisma.$transaction(async (tx) => {
    const stage = await tx.stage.findFirst({
      where: { id: stageId, challengeId },
      select: { id: true, isRubricLocked: true },
    });

    if (!stage) {
      throw new AppError(404, "NOT_FOUND", "Tahap tidak ditemukan");
    }

    if (stage.isRubricLocked) {
      throw new AppError(
        409,
        "RUBRIC_LOCKED",
        "Rubrik tahap sudah terkunci dan tidak dapat diubah",
      );
    }

    await tx.criterion.deleteMany({ where: { stageId } });

    return tx.stage.update({
      where: { id: stageId },
      data: {
        criteria: {
          create: criteria.map((criterion) => ({
            name: criterion.name,
            description: criterion.description ?? null,
            weight: criterion.weight,
            minScore: criterion.minScore,
            maxScore: 5,
          })),
        },
      },
      include: { criteria: true },
    });
  });
}

export async function findChallengesByRecruiter(recruiterId: string) {
  return prisma.challenge.findMany({
    where: { recruiterId },
    orderBy: { createdAt: "desc" },
    include: {
      stages: {
        orderBy: { order: "asc" },
        include: {
          criteria: true,
        },
      },
      _count: {
        select: {
          applications: true,
        },
      },
    },
  });
}

/**
 * Query khusus CANDIDATE: tidak menyertakan relasi `criteria` maupun `assessment`.
 */
export async function findChallengesForCandidate(candidateId: string) {
  return prisma.challenge.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      position: true,
      description: true,
      createdAt: true,
      updatedAt: true,
      recruiter: {
        select: {
          id: true,
          name: true,
        },
      },
      stages: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          name: true,
          instructions: true,
          order: true,
        },
      },
      applications: {
        where: { candidateId },
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });
}

export async function findChallengeDetailForRecruiter(challengeId: string) {
  return prisma.challenge.findUnique({
    where: { id: challengeId },
    include: {
      recruiter: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      stages: {
        orderBy: { order: "asc" },
        include: {
          criteria: true,
        },
      },
      applications: {
        orderBy: { createdAt: "desc" },
        include: {
          candidate: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          submissions: {
            orderBy: { submittedAt: "desc" },
            include: {
              assessment: {
                include: {
                  scores: true,
                },
              },
            },
          },
        },
      },
    },
  });
}

/**
 * Query detail khusus CANDIDATE: tidak menyertakan `criteria`, `assessment`,
 * maupun data lamaran/kiriman kandidat lain.
 */
export async function findChallengeDetailForCandidate(challengeId: string, candidateId: string) {
  return prisma.challenge.findUnique({
    where: { id: challengeId },
    select: {
      id: true,
      title: true,
      position: true,
      description: true,
      createdAt: true,
      updatedAt: true,
      recruiter: {
        select: {
          id: true,
          name: true,
        },
      },
      stages: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          name: true,
          instructions: true,
          order: true,
        },
      },
      applications: {
        where: { candidateId },
        select: {
          id: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          submissions: {
            orderBy: { submittedAt: "desc" },
            select: {
              id: true,
              stageId: true,
              repositoryUrl: true,
              summary: true,
              submittedAt: true,
            },
          },
        },
      },
    },
  });
}