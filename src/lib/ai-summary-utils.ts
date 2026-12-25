import {
  llmSummaryOutputSchema,
  type LlmSummaryOutput,
} from "@/validators/ai-summary.schema";

export interface AiSummaryDto {
  id: string;
  submissionId: string;
  mentionedStack: string[];
  claimedFeatures: string[];
  manualVerificationItems: string[];
  sourceReadmeFetched: boolean;
  modelUsed: string | null;
  generatedAt: string;
  updatedAt: string;
}

export interface AiSummaryRecordShape {
  id: string;
  submissionId: string;
  mentionedStack: unknown;
  claimedFeatures: unknown;
  manualVerificationItems: unknown;
  sourceReadmeFetched: boolean;
  modelUsed: string | null;
  generatedAt: Date;
  updatedAt: Date;
}

/**
 * Mengonversi nilai JSON dari Prisma menjadi string[] secara aman tanpa `any`.
 */
function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * Memetakan record database `AiSummary` ke format JSON API yang konsisten.
 */
export function formatAiSummaryDto(record: AiSummaryRecordShape): AiSummaryDto {
  return {
    id: record.id,
    submissionId: record.submissionId,
    mentionedStack: toStringArray(record.mentionedStack),
    claimedFeatures: toStringArray(record.claimedFeatures),
    manualVerificationItems: toStringArray(record.manualVerificationItems),
    sourceReadmeFetched: record.sourceReadmeFetched,
    modelUsed: record.modelUsed,
    generatedAt: record.generatedAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * Mengubah tautan repositori GitHub menjadi kandidat URL raw README.md
 * (mencoba cabang `main` lalu `master`). Jika bukan repo GitHub, kembalikan [].
 */
export function buildGithubReadmeCandidates(repositoryUrl: string): string[] {
  let parsed: URL;
  try {
    parsed = new URL(repositoryUrl.trim());
  } catch {
    return [];
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return [];
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") {
    return [];
  }

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length < 2) {
    return [];
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");
  if (!owner || !repo) {
    return [];
  }

  return [
    `https://raw.githubusercontent.com/${owner}/${repo}/main/README.md`,
    `https://raw.githubusercontent.com/${owner}/${repo}/master/README.md`,
    `https://raw.githubusercontent.com/${owner}/${repo}/main/readme.md`,
    `https://raw.githubusercontent.com/${owner}/${repo}/master/readme.md`,
  ];
}

/**
 * Membersihkan pembungkus markdown code fence (jika ada), parsing JSON,
 * lalu memvalidasi struktur hasil Gemini dengan Zod.
 */
export function parseLlmSummaryJson(rawText: string): LlmSummaryOutput {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Respons AI bukan format JSON yang valid");
  }

  return llmSummaryOutputSchema.parse(parsed);
}

/**
 * Menjalankan operasi async dengan batas waktu (`timeoutMs`) per percobaan
 * dan maksimum `maxRetries` kali percobaan ulang (default 1 -> total maks 2x).
 */
export async function executeWithTimeoutAndRetry<T>(
  task: (signal: AbortSignal, attempt: number) => Promise<T>,
  options: { timeoutMs: number; maxRetries: number },
): Promise<T> {
  const timeoutMs = Math.max(100, options.timeoutMs);
  const maxRetries = Math.max(0, options.maxRetries);
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        const timeoutError = new Error(`Permintaan AI melebihi batas waktu ${timeoutMs}ms`);
        controller.abort(timeoutError);
        reject(timeoutError);
      }, timeoutMs);
    });

    const taskPromise = task(controller.signal, attempt);
    // Cegah unhandled rejection jika timeout menang lebih dulu daripada task
    taskPromise.catch(() => undefined);

    try {
      return await Promise.race([taskPromise, timeoutPromise]);
    } catch (error: unknown) {
      lastError = error;
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Permintaan AI gagal");
}