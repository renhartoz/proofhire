import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import * as challengeRepo from "@/repositories/challenge.repo";
import {
  createChallenge,
  getChallengeDetail,
  listChallenges,
  updateStageRubric,
} from "@/services/challenge.service";
import {
  createChallengeSchema,
  stageIdSchema,
  updateStageRubricSchema,
  type UpdateStageRubricInput,
} from "@/validators/challenge.schema";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    challenge: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    stage: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const validStage = {
  name: "Penyaringan",
  instructions: "Kirim tautan repositori dan ringkasan solusi.",
  passThreshold: 70,
  criteria: [
    { name: "Kualitas Kode", weight: 40, minScore: 3 },
    { name: "Dokumentasi", weight: 30, minScore: 2 },
    { name: "Fungsionalitas", weight: 30, minScore: 3 },
  ],
};

const baseChallenge = {
  title: "Full-Stack Challenge",
  position: "Full-Stack Engineer",
  description: "Tantangan seleksi bertahap untuk posisi full-stack.",
};

describe("createChallengeSchema M2", () => {
  it("menerima multi-stage dengan total bobot 100 per tahap", () => {
    const result = createChallengeSchema.safeParse({
      ...baseChallenge,
      stages: [
        validStage,
        {
          name: "Teknis",
          instructions: "Kembangkan API dan sertakan pengujian edge case.",
          passThreshold: 75,
          criteria: [
            { name: "Arsitektur API", weight: 50, minScore: 3 },
            { name: "Pengujian & Edge Case", weight: 50, minScore: 3 },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("menolak total bobot tahap yang bukan 100 dengan error path stages.<index>.criteria", () => {
    const result = createChallengeSchema.safeParse({
      ...baseChallenge,
      stages: [validStage, { ...validStage, criteria: [{ name: "A", weight: 90, minScore: 1 }] }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path.join(".") === "stages.1.criteria")).toBe(true);
    }
  });

  it("menolak stages kosong, minScore di luar 1..5, dan passThreshold di luar 0..100", () => {
    const stage = (overrides: Record<string, unknown>) => ({
      ...validStage,
      ...overrides,
    });

    const cases = [
      // stages kosong
      { ...baseChallenge, stages: [] },
      // minScore 0
      {
        ...baseChallenge,
        stages: [stage({ criteria: [{ name: "A", weight: 100, minScore: 0 }] })],
      },
      // minScore 6
      {
        ...baseChallenge,
        stages: [stage({ criteria: [{ name: "A", weight: 100, minScore: 6 }] })],
      },
      // passThreshold < 0
      { ...baseChallenge, stages: [stage({ passThreshold: -1 })] },
      // passThreshold > 100
      { ...baseChallenge, stages: [stage({ passThreshold: 101 })] },
    ];

    for (const payload of cases) {
      expect(createChallengeSchema.safeParse(payload).success).toBe(false);
    }
  });

  it("menolak tahap tanpa kriteria dan bobot di luar 1..100", () => {
    const emptyCriteria = createChallengeSchema.safeParse({
      ...baseChallenge,
      stages: [{ ...validStage, criteria: [] }],
    });
    expect(emptyCriteria.success).toBe(false);

    const zeroWeight = createChallengeSchema.safeParse({
      ...baseChallenge,
      stages: [{ ...validStage, criteria: [{ name: "A", weight: 0, minScore: 1 }] }],
    });
    expect(zeroWeight.success).toBe(false);

    const fractionWeight = createChallengeSchema.safeParse({
      ...baseChallenge,
      stages: [
        {
          ...validStage,
          criteria: [
            { name: "A", weight: 50.5, minScore: 1 },
            { name: "B", weight: 49.5, minScore: 1 },
          ],
        },
      ],
    });
    expect(fractionWeight.success).toBe(false);
  });

  it("menerima passThreshold batas 0 dan 100 serta description kriteria opsional", () => {
    const result = createChallengeSchema.safeParse({
      ...baseChallenge,
      stages: [
        {
          name: "Penyaringan",
          instructions: "Kirim tautan repositori dan ringkasan solusi.",
          passThreshold: 0,
          criteria: [
            { name: "Kualitas Kode", description: "Kebersihan dan keterbacaan.", weight: 100, minScore: 1 },
          ],
        },
        {
          name: "Final",
          instructions: "Presentasikan hasil pekerjaan dan keputusan desain.",
          passThreshold: 100,
          criteria: [{ name: "Presentasi", weight: 100, minScore: 5 }],
        },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe("updateStageRubricSchema & stageIdSchema", () => {
  it("menerima criteria dengan total bobot tepat 100", () => {
    const result = updateStageRubricSchema.safeParse({
      criteria: [
        { name: "Kualitas Kode", weight: 40, minScore: 3 },
        { name: "Dokumentasi", weight: 60, minScore: 2 },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("menolak total bobot 90 dengan error path criteria", () => {
    const result = updateStageRubricSchema.safeParse({
      criteria: [{ name: "Kualitas Kode", weight: 90, minScore: 3 }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path.join(".") === "criteria")).toBe(true);
    }
  });

  it("menolak criteria kosong", () => {
    const result = updateStageRubricSchema.safeParse({ criteria: [] });
    expect(result.success).toBe(false);
  });

  it("menegakkan minScore 1..5 dan menolak nilai di luar rentang", () => {
    const withMinScore = (minScore: number) =>
      updateStageRubricSchema.safeParse({
        criteria: [{ name: "Kualitas Kode", weight: 100, minScore }],
      });

    expect(withMinScore(1).success).toBe(true);
    expect(withMinScore(5).success).toBe(true);
    expect(withMinScore(0).success).toBe(false);
    expect(withMinScore(6).success).toBe(false);
  });

  it("stageIdSchema menerima UUID dan menolak ID non-UUID", () => {
    expect(stageIdSchema.safeParse("550e8400-e29b-41d4-a716-446655440000").success).toBe(true);
    expect(stageIdSchema.safeParse("stage-1").success).toBe(false);
  });
});

const recruiterUser: AuthUser = {
  id: "recruiter-1",
  email: "recruiter@example.com",
  role: "RECRUITER",
};

const candidateUser: AuthUser = {
  id: "candidate-1",
  email: "candidate@example.com",
  role: "CANDIDATE",
};

function decimalLike(value: string) {
  return { toString: () => value };
}

const multiStageInput = createChallengeSchema.parse({
  ...baseChallenge,
  stages: [
    validStage,
    {
      name: "Teknis",
      instructions: "Kembangkan API dan sertakan pengujian edge case.",
      passThreshold: 75,
      criteria: [{ name: "Arsitektur API", weight: 100, minScore: 3 }],
    },
  ],
});

function makeRecruiterChallenge() {
  return {
    id: "challenge-1",
    recruiterId: recruiterUser.id,
    title: multiStageInput.title,
    position: multiStageInput.position,
    description: multiStageInput.description,
    stages: [
      {
        id: "stage-1",
        name: "Penyaringan",
        instructions: "Kirim tautan repositori dan ringkasan solusi.",
        order: 1,
        passThreshold: decimalLike("70.00"),
        isRubricLocked: false,
        criteria: [
          {
            id: "criterion-1",
            name: "Kualitas Kode",
            weight: 100,
            minScore: 3,
            maxScore: 5,
          },
        ],
      },
      {
        id: "stage-2",
        name: "Teknis",
        instructions: "Kembangkan API dan sertakan pengujian edge case.",
        order: 2,
        passThreshold: decimalLike("75.00"),
        isRubricLocked: false,
        criteria: [
          {
            id: "criterion-2",
            name: "Arsitektur API",
            weight: 100,
            minScore: 3,
            maxScore: 5,
          },
        ],
      },
    ],
  };
}

describe("challengeRepo & challengeService M2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("membuat challenge + nested stages berurutan dan criteria dengan minScore dalam transaksi", async () => {
    const tx = {
      challenge: {
        create: vi.fn().mockResolvedValue(makeRecruiterChallenge()),
      },
    };

    vi.mocked(prisma.$transaction).mockImplementation(((
      callback: (client: unknown) => unknown,
    ) => callback(tx)) as typeof prisma.$transaction);

    await challengeRepo.createChallengeWithStageAndCriteria(recruiterUser.id, multiStageInput);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.challenge.create).toHaveBeenCalledTimes(1);
    const createArgs = tx.challenge.create.mock.calls[0][0];
    const stagesCreate = createArgs.data.stages.create;

    expect(stagesCreate).toHaveLength(2);
    expect(stagesCreate[0]).toMatchObject({ order: 1, passThreshold: 70 });
    expect(stagesCreate[0].criteria.create).toHaveLength(3);
    expect(stagesCreate[0].criteria.create[0]).toMatchObject({
      weight: 40,
      minScore: 3,
      maxScore: 5,
    });
    expect(stagesCreate[1]).toMatchObject({ order: 2, passThreshold: 75 });
    expect(stagesCreate[1].criteria.create).toEqual([
      expect.objectContaining({ weight: 100, minScore: 3, maxScore: 5 }),
    ]);
  });

  it("createChallenge men-serialize passThreshold Decimal menjadi number dan menyertakan minScore", async () => {
    const created = makeRecruiterChallenge();
    vi.mocked(prisma.$transaction).mockImplementation(((
      callback: (client: unknown) => unknown,
    ) =>
      callback({
        challenge: { create: vi.fn().mockResolvedValue(created) },
      })) as typeof prisma.$transaction);

    const result = await createChallenge(recruiterUser, multiStageInput);

    expect(result.stages.map((stage) => stage.passThreshold)).toEqual([70, 75]);
    expect(result.stages.every((stage) => typeof stage.passThreshold === "number")).toBe(true);
    expect(result.stages[0].isRubricLocked).toBe(false);
    expect(result.stages[0].criteria[0]).toMatchObject({ minScore: 3 });
  });

  it("createChallenge menolak total bobot tahap tidak 100 secara defensif tanpa memanggil DB", async () => {
    const invalidInput = {
      ...multiStageInput,
      stages: [
        multiStageInput.stages[0],
        {
          ...multiStageInput.stages[1],
          criteria: [
            {
              ...multiStageInput.stages[1].criteria[0],
              weight: 90,
            },
          ],
        },
      ],
    };

    await expect(createChallenge(recruiterUser, invalidInput)).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [expect.objectContaining({ field: "stages.1.criteria" })],
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("listChallenges recruiter men-serialize passThreshold dan mempertahankan criteria", async () => {
    const challenge = makeRecruiterChallenge();
    vi.mocked(prisma.challenge.findMany).mockResolvedValue([
      { ...challenge, _count: { applications: 2 } },
    ] as unknown as Awaited<ReturnType<typeof prisma.challenge.findMany>>);

    type RecruiterListedChallenge = {
      applicationCount: number;
      stages: Array<{
        passThreshold: unknown;
        criteria: Array<{ minScore: number }>;
      }>;
    };
    const result = (await listChallenges(
      recruiterUser,
    )) as unknown as RecruiterListedChallenge[];

    expect(result).toHaveLength(1);
    expect(result[0].applicationCount).toBe(2);
    expect(result[0].stages.map((stage) => stage.passThreshold)).toEqual([70, 75]);
    expect(result[0].stages[0].criteria[0].minScore).toBe(3);
  });

  it("getChallengeDetail recruiter men-serialize passThreshold pada semua tahap", async () => {
    const challenge = {
      ...makeRecruiterChallenge(),
      applications: [],
    };
    vi.mocked(prisma.challenge.findUnique)
      .mockResolvedValueOnce({ recruiterId: recruiterUser.id } as unknown as Awaited<
        ReturnType<typeof prisma.challenge.findUnique>
      >)
      .mockResolvedValueOnce(challenge as unknown as Awaited<
        ReturnType<typeof prisma.challenge.findUnique>
      >);

    const result = (await getChallengeDetail(recruiterUser, "challenge-1")) as unknown as {
      stages: Array<{ passThreshold: unknown }>;
    };

    expect(result.stages.map((stage) => stage.passThreshold)).toEqual([70, 75]);
    expect(result.stages.every((stage) => typeof stage.passThreshold === "number")).toBe(true);
  });

  it("query kandidat tidak memilih criteria/passThreshold/minScore/isRubricLocked", async () => {
    vi.mocked(prisma.challenge.findMany).mockResolvedValue([]);
    await listChallenges(candidateUser);

    const listArgs = vi.mocked(prisma.challenge.findMany).mock.calls[0][0];
    const listSelect = JSON.stringify(listArgs);
    expect(listSelect).not.toContain("criteria");
    expect(listSelect).not.toContain("passThreshold");
    expect(listSelect).not.toContain("minScore");
    expect(listSelect).not.toContain("isRubricLocked");

    vi.mocked(prisma.challenge.findUnique).mockResolvedValue(null);
    await expect(getChallengeDetail(candidateUser, "challenge-1")).rejects.toMatchObject({
      status: 404,
    });

    const detailArgs = vi.mocked(prisma.challenge.findUnique).mock.calls[0][0];
    const detailSelect = JSON.stringify(detailArgs);
    expect(detailSelect).not.toContain("criteria");
    expect(detailSelect).not.toContain("passThreshold");
    expect(detailSelect).not.toContain("minScore");
    expect(detailSelect).not.toContain("isRubricLocked");
  });
});

function makeRubricStage(overrides: Record<string, unknown> = {}) {
  return {
    id: "stage-1",
    challengeId: "challenge-1",
    name: "Penyaringan",
    instructions: "Kirim tautan repositori dan ringkasan solusi.",
    order: 1,
    passThreshold: decimalLike("70.00"),
    isRubricLocked: false,
    criteria: [
      {
        id: "criterion-1",
        stageId: "stage-1",
        name: "Kualitas Kode",
        description: null,
        weight: 100,
        minScore: 3,
        maxScore: 5,
      },
    ],
    ...overrides,
  };
}

const validRubricInput = updateStageRubricSchema.parse({
  criteria: [
    { name: "Kualitas Kode", weight: 50, minScore: 3 },
    { name: "Dokumentasi", weight: 50, minScore: 2 },
  ],
});

function mockChallengeOwner(recruiterId: string = recruiterUser.id) {
  vi.mocked(prisma.challenge.findUnique).mockResolvedValue({ recruiterId } as unknown as Awaited<
    ReturnType<typeof prisma.challenge.findUnique>
  >);
}

function mockStageLookup(stage: ReturnType<typeof makeRubricStage> | null) {
  vi.mocked(prisma.stage.findFirst).mockResolvedValue(stage as unknown as Awaited<
    ReturnType<typeof prisma.stage.findFirst>
  >);
}

describe("updateStageRubric service M2", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("mengganti criteria unlocked dalam transaksi tanpa mengubah order/passThreshold dan men-serialize passThreshold", async () => {
    mockChallengeOwner();
    mockStageLookup(makeRubricStage());

    const updatedStage = makeRubricStage({
      criteria: [
        {
          id: "criterion-9",
          stageId: "stage-1",
          name: "Kualitas Kode",
          description: null,
          weight: 50,
          minScore: 3,
          maxScore: 5,
        },
        {
          id: "criterion-10",
          stageId: "stage-1",
          name: "Dokumentasi",
          description: null,
          weight: 50,
          minScore: 2,
          maxScore: 5,
        },
      ],
    });
    const tx = {
      stage: {
        findFirst: vi.fn().mockResolvedValue({ id: "stage-1", isRubricLocked: false }),
        update: vi.fn().mockResolvedValue(updatedStage),
      },
      criterion: {
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    vi.mocked(prisma.$transaction).mockImplementation(((
      callback: (client: unknown) => unknown,
    ) => callback(tx)) as typeof prisma.$transaction);

    const result = await updateStageRubric(
      recruiterUser,
      "challenge-1",
      "stage-1",
      validRubricInput,
    );

    expect(prisma.challenge.findUnique).toHaveBeenCalledWith({
      where: { id: "challenge-1" },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.criterion.deleteMany).toHaveBeenCalledWith({ where: { stageId: "stage-1" } });
    const updateArgs = tx.stage.update.mock.calls[0][0];
    expect(updateArgs.where).toEqual({ id: "stage-1" });
    expect(updateArgs.data).not.toHaveProperty("order");
    expect(updateArgs.data).not.toHaveProperty("passThreshold");
    expect(updateArgs.data.criteria.create).toHaveLength(2);
    expect(updateArgs.data.criteria.create[0]).toMatchObject({
      weight: 50,
      minScore: 3,
      maxScore: 5,
    });

    expect(result.stage.passThreshold).toBe(70);
    expect(typeof result.stage.passThreshold).toBe("number");
    expect(result.stage.order).toBe(1);
    expect(result.stage.isRubricLocked).toBe(false);
    expect(result.stage.criteria).toHaveLength(2);
  });

  it("menolak 409 RUBRIC_LOCKED tanpa menyentuh DB bila rubrik terkunci", async () => {
    mockChallengeOwner();
    mockStageLookup(makeRubricStage({ isRubricLocked: true }));

    await expect(
      updateStageRubric(recruiterUser, "challenge-1", "stage-1", validRubricInput),
    ).rejects.toMatchObject({ status: 409, code: "RUBRIC_LOCKED" });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("menolak 404 bila tahap tidak ada atau bukan milik challenge", async () => {
    mockChallengeOwner();
    mockStageLookup(null);

    await expect(
      updateStageRubric(recruiterUser, "challenge-1", "stage-x", validRubricInput),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("menolak 403 bila challenge milik recruiter lain dan 403 bila user bukan recruiter", async () => {
    mockChallengeOwner("recruiter-lain");

    await expect(
      updateStageRubric(recruiterUser, "challenge-1", "stage-1", validRubricInput),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(prisma.stage.findFirst).not.toHaveBeenCalled();

    vi.clearAllMocks();

    await expect(
      updateStageRubric(candidateUser, "challenge-1", "stage-1", validRubricInput),
    ).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    expect(prisma.challenge.findUnique).not.toHaveBeenCalled();
  });

  it("menolak 400 VALIDATION_ERROR bila total bobot bukan 100 secara defensif", async () => {
    mockChallengeOwner();
    mockStageLookup(makeRubricStage());

    const invalidRubric: UpdateStageRubricInput = {
      criteria: [{ name: "Kualitas Kode", description: undefined, weight: 90, minScore: 3 }],
    };

    await expect(
      updateStageRubric(recruiterUser, "challenge-1", "stage-1", invalidRubric),
    ).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [expect.objectContaining({ field: "criteria" })],
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
