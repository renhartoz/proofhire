import { describe, expect, it } from "vitest";
import {
  buildProgressView,
  feedbackLevelFromScore,
  type ProgressViewStageInput,
} from "@/services/progress-view";

const THREE_STAGES: ProgressViewStageInput[] = [
  {
    id: "stage-1",
    order: 1,
    name: "Penyaringan",
    instructions: "Instruksi tahap 1",
  },
  {
    id: "stage-2",
    order: 2,
    name: "Teknis",
    instructions: "Instruksi tahap 2",
  },
  {
    id: "stage-3",
    order: 3,
    name: "Final",
    instructions: "Instruksi tahap 3",
  },
];

describe("feedbackLevelFromScore", () => {
  it.each([
    [1, "Sangat kurang"],
    [2, "Kurang"],
    [3, "Cukup"],
    [4, "Baik"],
    [5, "Sangat baik"],
  ] as const)("memetakan nilai %i menjadi '%s'", (score, expected) => {
    expect(feedbackLevelFromScore(score)).toBe(expected);
  });
});

describe("buildProgressView", () => {
  it("(1) BERJALAN tahap 2 BELUM_KIRIM dari 3 tahap -> canSubmit true, tahap 3 TERKUNCI", () => {
    const result = buildProgressView({
      application: {
        id: "app-1",
        status: "BERJALAN",
        currentStageId: "stage-2",
      },
      stages: THREE_STAGES,
      stageProgresses: [
        { stageId: "stage-1", status: "DINILAI" },
        { stageId: "stage-2", status: "BELUM_KIRIM" },
      ],
      submissions: [
        { stageId: "stage-1", submittedAt: "2026-12-20T08:00:00.000Z" },
      ],
      assessments: [
        {
          stageId: "stage-1",
          passed: true,
          scores: [{ dimension: "Kualitas Kode", score: 4 }],
        },
      ],
    });

    expect(result.application).toEqual({ id: "app-1", status: "BERJALAN" });
    expect(result.position).toEqual({ current: 2, total: 3 });
    expect(result.activeStage).toEqual({
      id: "stage-2",
      order: 2,
      name: "Teknis",
      instructions: "Instruksi tahap 2",
      canSubmit: true,
    });
    expect(result.stages.map((s) => s.label)).toEqual([
      "SELESAI",
      "AKTIF",
      "TERKUNCI",
    ]);
    expect(result.stages[1].progress).toBe("BELUM_KIRIM");
    expect(result.stages[1].result).toBeNull();
    expect(result.stages[1].feedback).toBeNull();
    expect(result.stages[2].progress).toBeNull();
    expect(result.stages[2].notContinued).toBe(false);
  });

  it("(2) MENUNGGU_PENILAIAN memuat submittedAt dan canSubmit false", () => {
    const result = buildProgressView({
      application: {
        id: "app-2",
        status: "BERJALAN",
        currentStageId: "stage-2",
      },
      stages: THREE_STAGES,
      stageProgresses: [
        { stageId: "stage-1", status: "DINILAI" },
        { stageId: "stage-2", status: "MENUNGGU_PENILAIAN" },
      ],
      submissions: [
        { stageId: "stage-1", submittedAt: "2026-12-20T08:00:00.000Z" },
        {
          stageId: "stage-2",
          submittedAt: new Date("2026-12-21T09:30:00.000Z"),
        },
      ],
      assessments: [
        {
          stageId: "stage-1",
          passed: true,
          scores: [{ dimension: "Kualitas Kode", score: 5 }],
        },
      ],
    });

    expect(result.activeStage.canSubmit).toBe(false);
    expect(result.stages[1].label).toBe("AKTIF");
    expect(result.stages[1].progress).toBe("MENUNGGU_PENILAIAN");
    expect(result.stages[1].submittedAt).toBe("2026-12-21T09:30:00.000Z");
    expect(result.stages[1].result).toBeNull();
    expect(result.stages[1].feedback).toBeNull();
  });

  it("(3) tahap 1 LOLOS dengan feedback bertingkat benar", () => {
    const result = buildProgressView({
      application: {
        id: "app-3",
        status: "BERJALAN",
        currentStageId: "stage-2",
      },
      stages: THREE_STAGES,
      stageProgresses: [
        { stageId: "stage-1", status: "DINILAI" },
        { stageId: "stage-2", status: "BELUM_KIRIM" },
      ],
      submissions: [
        { stageId: "stage-1", submittedAt: "2026-12-20T08:00:00.000Z" },
      ],
      assessments: [
        {
          stageId: "stage-1",
          passed: true,
          scores: [
            { dimension: "Kualitas Kode", score: 5 },
            { dimension: "Dokumentasi", score: 4 },
            { dimension: "Fungsionalitas", score: 3 },
          ],
        },
      ],
    });

    expect(result.stages[0].result).toBe("LOLOS");
    expect(result.stages[0].feedback).toEqual([
      { dimension: "Kualitas Kode", level: "Sangat baik" },
      { dimension: "Dokumentasi", level: "Baik" },
      { dimension: "Fungsionalitas", level: "Cukup" },
    ]);
  });

  it("(4) GUGUR di tahap 2 -> tahap 2 TIDAK_LOLOS, tahap 3 notContinued, canSubmit false", () => {
    const result = buildProgressView({
      application: {
        id: "app-4",
        status: "GUGUR",
        currentStageId: "stage-2",
      },
      stages: THREE_STAGES,
      stageProgresses: [
        { stageId: "stage-1", status: "DINILAI" },
        { stageId: "stage-2", status: "DINILAI" },
      ],
      submissions: [
        { stageId: "stage-1", submittedAt: "2026-12-20T08:00:00.000Z" },
        { stageId: "stage-2", submittedAt: "2026-12-21T08:00:00.000Z" },
      ],
      assessments: [
        {
          stageId: "stage-1",
          passed: true,
          scores: [{ dimension: "Kualitas Kode", score: 4 }],
        },
        {
          stageId: "stage-2",
          passed: false,
          scores: [
            { dimension: "Arsitektur API", score: 2 },
            { dimension: "Pengujian & Edge Case", score: 4 },
          ],
        },
      ],
    });

    expect(result.activeStage.canSubmit).toBe(false);
    expect(result.stages[0]).toMatchObject({
      label: "SELESAI",
      result: "LOLOS",
      notContinued: false,
    });
    expect(result.stages[1]).toMatchObject({
      label: "SELESAI",
      progress: "DINILAI",
      result: "TIDAK_LOLOS",
      notContinued: false,
      feedback: [
        { dimension: "Arsitektur API", level: "Kurang" },
        { dimension: "Pengujian & Edge Case", level: "Baik" },
      ],
    });
    expect(result.stages[2]).toMatchObject({
      label: "TERKUNCI",
      progress: null,
      result: null,
      notContinued: true,
      feedback: null,
    });
  });

  it("(5) DITERIMA -> semua SELESAI dan position 3/3", () => {
    const result = buildProgressView({
      application: {
        id: "app-5",
        status: "DITERIMA",
        currentStageId: "stage-3",
      },
      stages: THREE_STAGES,
      stageProgresses: [
        { stageId: "stage-1", status: "DINILAI" },
        { stageId: "stage-2", status: "DINILAI" },
        { stageId: "stage-3", status: "DINILAI" },
      ],
      submissions: [
        { stageId: "stage-1", submittedAt: "2026-12-20T08:00:00.000Z" },
        { stageId: "stage-2", submittedAt: "2026-12-21T08:00:00.000Z" },
        { stageId: "stage-3", submittedAt: "2026-12-22T08:00:00.000Z" },
      ],
      assessments: [
        {
          stageId: "stage-1",
          passed: true,
          scores: [{ dimension: "Kualitas Kode", score: 5 }],
        },
        {
          stageId: "stage-2",
          passed: true,
          scores: [{ dimension: "Arsitektur API", score: 5 }],
        },
        {
          stageId: "stage-3",
          passed: true,
          scores: [{ dimension: "Desain Sistem", score: 5 }],
        },
      ],
    });

    expect(result.position).toEqual({ current: 3, total: 3 });
    expect(result.activeStage.canSubmit).toBe(false);
    expect(result.stages.map((s) => s.label)).toEqual([
      "SELESAI",
      "SELESAI",
      "SELESAI",
    ]);
    expect(result.stages.every((s) => s.result === "LOLOS" && !s.notContinued)).toBe(
      true,
    );
  });

  it("(7) tidak ada kebocoran kunci sensitif (score, totalScore, weight, passThreshold, minScore, notes, decisionReason)", () => {
    const result = buildProgressView({
      application: {
        id: "app-7",
        status: "BERJALAN",
        currentStageId: "stage-2",
      },
      stages: THREE_STAGES,
      stageProgresses: [
        { stageId: "stage-1", status: "DINILAI" },
        { stageId: "stage-2", status: "BELUM_KIRIM" },
      ],
      submissions: [
        { stageId: "stage-1", submittedAt: "2026-12-20T08:00:00.000Z" },
      ],
      assessments: [
        {
          stageId: "stage-1",
          passed: true,
          scores: [
            { dimension: "Kualitas Kode", score: 5 },
            { dimension: "Dokumentasi", score: 1 },
          ],
        },
      ],
    });

    const serialized = JSON.stringify(result);
    const forbiddenKeys = [
      "score",
      "totalScore",
      "weight",
      "passThreshold",
      "minScore",
      "notes",
      "decisionReason",
    ];

    for (const key of forbiddenKeys) {
      expect(serialized).not.toContain(`"${key}"`);
    }
  });
});
