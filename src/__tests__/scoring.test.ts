import { describe, expect, it } from "vitest";
import {
  calculateWeightedScore,
  evaluateStageDecision,
  roundScore,
  type ScoringCriterion,
} from "@/lib/scoring";

const PENYARINGAN_CRITERIA: ScoringCriterion[] = [
  { id: "kualitas-kode", name: "Kualitas Kode", weight: 40, minScore: 3, maxScore: 5 },
  { id: "dokumentasi", name: "Dokumentasi", weight: 30, minScore: 2, maxScore: 5 },
  { id: "fungsionalitas", name: "Fungsionalitas", weight: 30, minScore: 3, maxScore: 5 },
];

const FINAL_CRITERIA: ScoringCriterion[] = [
  { id: "desain-sistem", name: "Desain Sistem", weight: 60, minScore: 4, maxScore: 5 },
  { id: "presentasi", name: "Presentasi & Kejelasan", weight: 40, minScore: 3, maxScore: 5 },
];

describe("roundScore", () => {
  it("membulatkan ke 2 desimal", () => {
    expect(roundScore(66.666)).toBe(66.67);
    expect(roundScore(80)).toBe(80);
    expect(roundScore(79.994)).toBe(79.99);
  });
});

describe("calculateWeightedScore", () => {
  it("menghitung contoh guideline: 30% nilai 4 + 70% nilai 3 = 66", () => {
    const criteria: ScoringCriterion[] = [
      { id: "a", name: "A", weight: 30, minScore: 1 },
      { id: "b", name: "B", weight: 70, minScore: 1 },
    ];

    expect(
      calculateWeightedScore(criteria, [
        { criterionId: "a", score: 4 },
        { criterionId: "b", score: 3 },
      ]),
    ).toBe(66);
  });

  it("menerima skor dalam bentuk record dan menghormati maxScore", () => {
    const criteria: ScoringCriterion[] = [
      { id: "a", name: "A", weight: 50, minScore: 1, maxScore: 10 },
      { id: "b", name: "B", weight: 50, minScore: 1, maxScore: 5 },
    ];

    expect(calculateWeightedScore(criteria, { a: 8, b: 4 })).toBe(80);
  });

  it("melempar error bila ada kriteria yang belum diberi skor", () => {
    expect(() =>
      calculateWeightedScore(PENYARINGAN_CRITERIA, [
        { criterionId: "kualitas-kode", score: 4 },
      ]),
    ).toThrow(/belum diisi/i);
  });
});

describe("evaluateStageDecision", () => {
  it("skor tepat pada ambang dan seluruh dimensi memenuhi minimum -> lulus & lanjut tahap", () => {
    const criteria: ScoringCriterion[] = [
      { id: "a", name: "Arsitektur API", weight: 50, minScore: 3, maxScore: 5 },
      { id: "b", name: "Pengujian & Edge Case", weight: 50, minScore: 3, maxScore: 5 },
    ];

    const result = evaluateStageDecision({
      stageName: "Teknis",
      criteria,
      scores: [
        { criterionId: "a", score: 4 },
        { criterionId: "b", score: 4 },
      ],
      passThreshold: 80,
      isFinalStage: false,
      nextStageName: "Final",
    });

    expect(result.totalScore).toBe(80);
    expect(result.thresholdMet).toBe(true);
    expect(result.minimumScoreMet).toBe(true);
    expect(result.passed).toBe(true);
    expect(result.outcome).toBe("ADVANCE");
    expect(result.failedCriteria).toEqual([]);
    expect(result.decisionReason).toBe(
      "Lulus tahap Teknis (skor 80 >= ambang 80, seluruh dimensi memenuhi minimum); lanjut ke Final.",
    );
  });

  it("skor total memenuhi ambang tetapi 1 dimensi di bawah minimum -> GUGUR dengan alasan dimensi", () => {
    const result = evaluateStageDecision({
      stageName: "Penyaringan",
      criteria: PENYARINGAN_CRITERIA,
      scores: [
        { criterionId: "kualitas-kode", score: 2 }, // 40 * 2/5 = 16, min 3
        { criterionId: "dokumentasi", score: 5 }, // 30 * 5/5 = 30, min 2
        { criterionId: "fungsionalitas", score: 5 }, // 30 * 5/5 = 30, min 3
      ],
      passThreshold: 70,
      isFinalStage: false,
      nextStageName: "Teknis",
    });

    expect(result.totalScore).toBe(76);
    expect(result.thresholdMet).toBe(true);
    expect(result.minimumScoreMet).toBe(false);
    expect(result.passed).toBe(false);
    expect(result.outcome).toBe("REJECTED");
    expect(result.failedCriteria).toEqual([
      {
        criterionId: "kualitas-kode",
        criterionName: "Kualitas Kode",
        score: 2,
        minScore: 3,
      },
    ]);
    expect(result.decisionReason).toContain("Gugur pada tahap Penyaringan");
    expect(result.decisionReason).toContain("Kualitas Kode");
    expect(result.decisionReason).toContain("minimum 3");
  });

  it("skor di bawah ambang meski semua dimensi memenuhi minimum -> GUGUR", () => {
    const result = evaluateStageDecision({
      stageName: "Penyaringan",
      criteria: PENYARINGAN_CRITERIA,
      scores: [
        { criterionId: "kualitas-kode", score: 3 },
        { criterionId: "dokumentasi", score: 2 },
        { criterionId: "fungsionalitas", score: 3 },
      ],
      passThreshold: 70,
      isFinalStage: false,
      nextStageName: "Teknis",
    });

    expect(result.totalScore).toBe(54);
    expect(result.thresholdMet).toBe(false);
    expect(result.minimumScoreMet).toBe(true);
    expect(result.outcome).toBe("REJECTED");
    expect(result.decisionReason).toContain("di bawah ambang 70");
    expect(result.decisionReason).not.toContain("dimensi berikut");
  });

  it("skor di bawah ambang sekaligus ada dimensi di bawah minimum -> GUGUR dengan dua alasan", () => {
    const result = evaluateStageDecision({
      stageName: "Penyaringan",
      criteria: PENYARINGAN_CRITERIA,
      scores: [
        { criterionId: "kualitas-kode", score: 2 },
        { criterionId: "dokumentasi", score: 2 },
        { criterionId: "fungsionalitas", score: 2 },
      ],
      passThreshold: 70,
      isFinalStage: false,
      nextStageName: "Teknis",
    });

    expect(result.outcome).toBe("REJECTED");
    expect(result.thresholdMet).toBe(false);
    expect(result.minimumScoreMet).toBe(false);
    expect(result.decisionReason).toContain("di bawah ambang 70");
    expect(result.decisionReason).toContain(" dan ");
    expect(result.decisionReason).toContain("Kualitas Kode");
    expect(result.decisionReason).toContain("Fungsionalitas");
  });

  it("lulus pada tahap terakhir -> DITERIMA", () => {
    const result = evaluateStageDecision({
      stageName: "Final",
      criteria: FINAL_CRITERIA,
      scores: [
        { criterionId: "desain-sistem", score: 5 }, // 60 * 5/5 = 60, min 4
        { criterionId: "presentasi", score: 4 }, // 40 * 4/5 = 32, min 3
      ],
      passThreshold: 80,
      isFinalStage: true,
    });

    expect(result.totalScore).toBe(92);
    expect(result.passed).toBe(true);
    expect(result.outcome).toBe("ACCEPTED");
    expect(result.decisionReason).toBe(
      "Lulus tahap akhir Final (skor 92 >= ambang 80); lamaran DITERIMA.",
    );
  });

  it("lulus ambang di tahap final tetapi 1 dimensi di bawah minimum -> tetap GUGUR", () => {
    const result = evaluateStageDecision({
      stageName: "Final",
      criteria: FINAL_CRITERIA,
      scores: [
        { criterionId: "desain-sistem", score: 5 }, // 60, min 4
        { criterionId: "presentasi", score: 2 }, // 16, min 3 -> total 76
      ],
      passThreshold: 75,
      isFinalStage: true,
    });

    expect(result.totalScore).toBe(76);
    expect(result.outcome).toBe("REJECTED");
    expect(result.decisionReason).toContain("Presentasi & Kejelasan");
  });

  it("skor desimal tipis di bawah ambang (66.67 < 66.68) -> GUGUR", () => {
    const criteria: ScoringCriterion[] = [
      { id: "a", name: "A", weight: 50, minScore: 1, maxScore: 3 },
      { id: "b", name: "B", weight: 50, minScore: 1, maxScore: 3 },
    ];
    const result = evaluateStageDecision({
      stageName: "Teknis",
      criteria,
      scores: { a: 2, b: 2 },
      passThreshold: 66.68,
      isFinalStage: false,
      nextStageName: "Final",
    });

    expect(result.totalScore).toBe(66.67);
    expect(result.outcome).toBe("REJECTED");
  });

  it("melempar error bila tahap non-final tidak menyertakan nextStageName", () => {
    expect(() =>
      evaluateStageDecision({
        stageName: "Penyaringan",
        criteria: PENYARINGAN_CRITERIA,
        scores: { "kualitas-kode": 4, dokumentasi: 4, fungsionalitas: 4 },
        passThreshold: 70,
        isFinalStage: false,
      }),
    ).toThrow(/nextStageName/i);
  });
});