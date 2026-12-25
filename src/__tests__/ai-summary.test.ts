import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildGithubReadmeCandidates,
  executeWithTimeoutAndRetry,
  formatAiSummaryDto,
  parseLlmSummaryJson,
} from "@/lib/ai-summary-utils";

const mockAssertSubmissionRecruiter = vi.fn();
const mockFindAiSummaryBySubmissionId = vi.fn();
const mockUpsertAiSummary = vi.fn();

vi.mock("@/lib/auth", () => ({
  assertSubmissionRecruiter: (...args: unknown[]) =>
    mockAssertSubmissionRecruiter(...args),
}));

vi.mock("@/repositories/ai-summary.repo", () => ({
  findAiSummaryBySubmissionId: (...args: unknown[]) =>
    mockFindAiSummaryBySubmissionId(...args),
  upsertAiSummary: (...args: unknown[]) => mockUpsertAiSummary(...args),
}));

import {
  generateSubmissionAiSummary,
  getSubmissionAiSummary,
} from "@/services/ai-summary.service";

const MOCK_SUBMISSION = {
  id: "a0000000-0000-4000-8000-000000000402",
  applicationId: "a0000000-0000-4000-8000-000000000301",
  stageId: "a0000000-0000-4000-8000-000000000102",
  repositoryUrl: "https://github.com/proofhire-demo/fullstack-stage-2",
  summary:
    "API multi-stage dengan validasi Zod, transaksi Prisma atomik, dan unit test kelulusan.",
  submittedAt: new Date("2026-12-19T02:00:00.000Z"),
};

const MOCK_CACHED_SUMMARY = {
  id: "a0000000-0000-4000-8000-000000000701",
  submissionId: MOCK_SUBMISSION.id,
  mentionedStack: ["Next.js", "TypeScript", "Prisma"],
  claimedFeatures: ["API multi-stage", "Transaksi Prisma atomik"],
  manualVerificationItems: ["Cek rollback transaksi", "Jalankan npm test"],
  sourceReadmeFetched: true,
  modelUsed: "gemini-flash-lite-latest",
  generatedAt: new Date("2026-12-19T02:05:00.000Z"),
  updatedAt: new Date("2026-12-19T02:05:00.000Z"),
};

describe("buildGithubReadmeCandidates", () => {
  it("menghasilkan kandidat URL raw README untuk repositori GitHub standar", () => {
    const urls = buildGithubReadmeCandidates(
      "https://github.com/proofhire-demo/sample-repo",
    );

    expect(urls).toEqual([
      "https://raw.githubusercontent.com/proofhire-demo/sample-repo/main/README.md",
      "https://raw.githubusercontent.com/proofhire-demo/sample-repo/master/README.md",
      "https://raw.githubusercontent.com/proofhire-demo/sample-repo/main/readme.md",
      "https://raw.githubusercontent.com/proofhire-demo/sample-repo/master/readme.md",
    ]);
  });

  it("menghapus akhiran .git pada nama repositori GitHub", () => {
    const urls = buildGithubReadmeCandidates(
      "https://www.github.com/proofhire-demo/sample-repo.git",
    );

    expect(urls[0]).toBe(
      "https://raw.githubusercontent.com/proofhire-demo/sample-repo/main/README.md",
    );
  });

  it("mengembalikan array kosong untuk URL non-GitHub atau tidak valid", () => {
    expect(buildGithubReadmeCandidates("https://gitlab.com/user/repo")).toEqual([]);
    expect(buildGithubReadmeCandidates("bukan-url")).toEqual([]);
    expect(buildGithubReadmeCandidates("https://github.com/only-owner")).toEqual([]);
  });
});

describe("parseLlmSummaryJson", () => {
  it("mem-parsing JSON bersih dan membuang item kosong / duplikat", () => {
    const raw = JSON.stringify({
      mentionedStack: [" Next.js ", "Prisma", "Prisma", ""],
      claimedFeatures: ["Auth cookie", "  "],
      manualVerificationItems: ["Cek validasi Zod"],
    });

    const parsed = parseLlmSummaryJson(raw);
    expect(parsed).toEqual({
      mentionedStack: ["Next.js", "Prisma"],
      claimedFeatures: ["Auth cookie"],
      manualVerificationItems: ["Cek validasi Zod"],
    });
  });

  it("membersihkan pembungkus markdown code fence sebelum parsing", () => {
    const raw = [
      "```json",
      '{"mentionedStack":["Go"],"claimedFeatures":["Queue API"],"manualVerificationItems":["Cek concurrency"]}',
      "```",
    ].join("\n");

    const parsed = parseLlmSummaryJson(raw);
    expect(parsed.mentionedStack).toEqual(["Go"]);
    expect(parsed.claimedFeatures).toEqual(["Queue API"]);
  });

  it("melempar error jika respons bukan JSON atau seluruh array kosong", () => {
    expect(() => parseLlmSummaryJson("bukan json")).toThrow(/JSON/i);
    expect(() =>
      parseLlmSummaryJson(
        JSON.stringify({
          mentionedStack: [],
          claimedFeatures: [],
          manualVerificationItems: [],
        }),
      ),
    ).toThrow();
  });
});

describe("formatAiSummaryDto", () => {
  it("memetakan record Prisma ke DTO dengan tipe string[] dan tanggal ISO", () => {
    const dto = formatAiSummaryDto({
      ...MOCK_CACHED_SUMMARY,
      mentionedStack: ["Next.js", 123, "  Prisma  "],
    });

    expect(dto.mentionedStack).toEqual(["Next.js", "Prisma"]);
    expect(dto.generatedAt).toBe("2026-12-19T02:05:00.000Z");
  });
});

describe("executeWithTimeoutAndRetry", () => {
  it("mengembalikan hasil segera saat percobaan pertama berhasil", async () => {
    const task = vi.fn().mockResolvedValue("ok");
    const result = await executeWithTimeoutAndRetry(task, {
      timeoutMs: 1000,
      maxRetries: 1,
    });

    expect(result).toBe("ok");
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("melakukan maksimal 1 kali percobaan ulang lalu berhasil di percobaan ke-2", async () => {
    const task = vi
      .fn()
      .mockRejectedValueOnce(new Error("sementara gagal"))
      .mockResolvedValueOnce("sukses-retry");

    const result = await executeWithTimeoutAndRetry(task, {
      timeoutMs: 1000,
      maxRetries: 1,
    });

    expect(result).toBe("sukses-retry");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("berhenti setelah 1 percobaan awal + 1 retry dan melempar error terakhir", async () => {
    const task = vi.fn().mockRejectedValue(new Error("service down"));

    await expect(
      executeWithTimeoutAndRetry(task, { timeoutMs: 1000, maxRetries: 1 }),
    ).rejects.toThrow("service down");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("membatalkan task yang melewati timeout dan mencoba ulang sesuai maxRetries", async () => {
    const task = vi.fn(
      (signal: AbortSignal) =>
        new Promise<string>((_, reject) => {
          signal.addEventListener("abort", () => {
            reject(new Error("aborted"));
          });
        }),
    );

    await expect(
      executeWithTimeoutAndRetry(task, { timeoutMs: 100, maxRetries: 1 }),
    ).rejects.toThrow(/batas waktu|aborted/i);
    expect(task).toHaveBeenCalledTimes(2);
  });
});

describe("ai-summary.service (cache, Gemini generate, & fallback)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = {
      ...originalEnv,
      AI_PROVIDER_API_KEY: "test-gemini-key-12345",
      AI_MODEL: "gemini-flash-lite-latest",
      AI_TIMEOUT_MS: "1000",
      AI_MAX_RETRIES: "1",
      AI_FORCE_FAIL: "false",
    };
    mockAssertSubmissionRecruiter.mockResolvedValue(MOCK_SUBMISSION);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("GET mengembalikan cache DB tanpa memanggil LLM", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mockFindAiSummaryBySubmissionId.mockResolvedValue(MOCK_CACHED_SUMMARY);

    const result = await getSubmissionAiSummary(MOCK_SUBMISSION.id, "recruiter-1");

    expect(result).not.toBeNull();
    expect(result?.mentionedStack).toEqual(["Next.js", "TypeScript", "Prisma"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("POST dengan regenerate=false mengembalikan cache yang ada tanpa memanggil LLM", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mockFindAiSummaryBySubmissionId.mockResolvedValue(MOCK_CACHED_SUMMARY);

    const result = await generateSubmissionAiSummary(
      MOCK_SUBMISSION.id,
      "recruiter-1",
      { regenerate: false, simulateFailure: false },
    );

    expect(result.available).toBe(true);
    expect(result.cached).toBe(true);
    expect(result.summary?.id).toBe(MOCK_CACHED_SUMMARY.id);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mockUpsertAiSummary).not.toHaveBeenCalled();
  });

  it("POST membuat ringkasan baru dari README + summary kandidat lalu menyimpannya ke DB", async () => {
    mockFindAiSummaryBySubmissionId.mockResolvedValue(null);
    mockUpsertAiSummary.mockResolvedValue(MOCK_CACHED_SUMMARY);

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("raw.githubusercontent.com")) {
        return new Response("# Project README\nBuilt with Next.js & Prisma", {
          status: 200,
        });
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      mentionedStack: ["Next.js", "TypeScript", "Prisma"],
                      claimedFeatures: ["API multi-stage"],
                      manualVerificationItems: ["Jalankan npm test"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateSubmissionAiSummary(
      MOCK_SUBMISSION.id,
      "recruiter-1",
      { regenerate: false, simulateFailure: false },
    );

    expect(result.available).toBe(true);
    expect(result.cached).toBe(false);
    expect(result.summary?.sourceReadmeFetched).toBe(true);
    expect(mockUpsertAiSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        submissionId: MOCK_SUBMISSION.id,
        sourceReadmeFetched: true,
        modelUsed: "gemini-flash-lite-latest",
      }),
    );
  });

  it("POST tetap berhasil dengan sourceReadmeFetched=false bila README GitHub 404", async () => {
    mockFindAiSummaryBySubmissionId.mockResolvedValue(null);
    mockUpsertAiSummary.mockResolvedValue({
      ...MOCK_CACHED_SUMMARY,
      sourceReadmeFetched: false,
    });

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("raw.githubusercontent.com")) {
        return new Response("Not Found", { status: 404 });
      }

      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      mentionedStack: ["Prisma"],
                      claimedFeatures: ["Validasi Zod"],
                      manualVerificationItems: ["Cek repository secara manual"],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateSubmissionAiSummary(
      MOCK_SUBMISSION.id,
      "recruiter-1",
      { regenerate: false, simulateFailure: false },
    );

    expect(result.available).toBe(true);
    expect(result.summary?.sourceReadmeFetched).toBe(false);
    expect(mockUpsertAiSummary).toHaveBeenCalledWith(
      expect.objectContaining({ sourceReadmeFetched: false }),
    );
  });

  it("POST mengembalikan fallback dengan teks asli saat simulateFailure=true atau AI_FORCE_FAIL=true", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mockFindAiSummaryBySubmissionId.mockResolvedValue(null);

    const simResult = await generateSubmissionAiSummary(
      MOCK_SUBMISSION.id,
      "recruiter-1",
      { regenerate: true, simulateFailure: true },
    );

    expect(simResult.available).toBe(false);
    expect(simResult.summary).toBeNull();
    expect(simResult.candidateSummary).toBe(MOCK_SUBMISSION.summary);
    expect(fetchMock).not.toHaveBeenCalled();

    process.env.AI_FORCE_FAIL = "true";
    const envResult = await generateSubmissionAiSummary(
      MOCK_SUBMISSION.id,
      "recruiter-1",
      { regenerate: true, simulateFailure: false },
    );

    expect(envResult.available).toBe(false);
    expect(envResult.candidateSummary).toBe(MOCK_SUBMISSION.summary);
  });

  it("POST melakukan 1x retry saat Gemini error lalu fallback aman tanpa menghapus cache", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFindAiSummaryBySubmissionId.mockResolvedValue(null);

    let geminiCalls = 0;
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("raw.githubusercontent.com")) {
        return new Response("Not Found", { status: 404 });
      }
      geminiCalls += 1;
      return new Response("Upstream error", { status: 503 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateSubmissionAiSummary(
      MOCK_SUBMISSION.id,
      "recruiter-1",
      { regenerate: true, simulateFailure: false },
    );

    expect(geminiCalls).toBe(2); // 1 percobaan awal + 1 retry
    expect(result.available).toBe(false);
    expect(result.summary).toBeNull();
    expect(result.candidateSummary).toBe(MOCK_SUBMISSION.summary);
    expect(mockUpsertAiSummary).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });
});
