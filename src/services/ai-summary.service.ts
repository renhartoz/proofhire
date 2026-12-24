import { assertSubmissionRecruiter } from "@/lib/auth";
import {
  buildGithubReadmeCandidates,
  executeWithTimeoutAndRetry,
  formatAiSummaryDto,
  parseLlmSummaryJson,
  type AiSummaryDto,
} from "@/lib/ai-summary-utils";
import {
  findAiSummaryBySubmissionId,
  upsertAiSummary,
} from "@/repositories/ai-summary.repo";
import type {
  GenerateAiSummaryBody,
  LlmSummaryOutput,
} from "@/validators/ai-summary.schema";

const DEFAULT_AI_MODEL = "gemini-flash-lite-latest";
const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MAX_RETRIES = 1;
const README_TIMEOUT_MS = 3000;
const MAX_README_CHARS = 8000;

export interface AiSummaryResult {
  available: boolean;
  cached: boolean;
  summary: AiSummaryDto | null;
  fallbackReason?: string;
  candidateSummary: string;
  repositoryUrl: string;
}

function readIntEnv(name: string, fallback: number, min: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
}

function isMissingOrPlaceholderKey(apiKey: string | undefined): boolean {
  if (!apiKey) return true;
  const trimmed = apiKey.trim();
  return trimmed.length === 0 || trimmed.startsWith("replace-with-");
}

/**
 * Mengambil README.md dari repositori GitHub publik secara paralel (best-effort)
 * dengan 1 batas waktu total (`README_TIMEOUT_MS`) agar tidak memakan waktu lama
 * di serverless function. Jika gagal, tetap lanjut dengan `fetched: false`.
 */
async function fetchRepositoryReadme(
  repositoryUrl: string,
): Promise<{ text: string | null; fetched: boolean }> {
  const candidates = buildGithubReadmeCandidates(repositoryUrl);
  if (candidates.length === 0) {
    return { text: null, fetched: false };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(new Error(`Fetch README melebihi batas waktu ${README_TIMEOUT_MS}ms`));
  }, README_TIMEOUT_MS);

  try {
    const text = await Promise.any(
      candidates.map(async (rawUrl) => {
        const response = await fetch(rawUrl, {
          signal: controller.signal,
          headers: { Accept: "text/plain" },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const content = (await response.text()).trim();
        if (content.length === 0) {
          throw new Error("README kosong");
        }

        return content.slice(0, MAX_README_CHARS);
      }),
    );

    return { text, fetched: true };
  } catch {
    return { text: null, fetched: false };
  } finally {
    clearTimeout(timeoutId);
    controller.abort();
  }
}

function buildSummaryPrompt(input: {
  repositoryUrl: string;
  candidateSummary: string;
  readmeText: string | null;
}): string {
  const readmeSection = input.readmeText
    ? `README Repositori:\n${input.readmeText}`
    : "README Repositori: (tidak tersedia / tidak dapat diakses)";

  return [
    "Kamu adalah asisten peninjau teknis untuk recruiter di platform ProofHire.",
    "Tugasmu HANYA merangkum informasi objektif dari kiriman kandidat ke dalam format JSON.",
    "Jangan memberikan skor numerik atau keputusan lulus/gugur.",
    "Kembalikan HANYA objek JSON valid dengan tepat 3 properti bertipe array of string (bahasa Indonesia ringkas):",
    '1. "mentionedStack": daftar teknologi, bahasa pemrograman, framework, atau database yang disebut.',
    '2. "claimedFeatures": daftar fitur utama yang diklaim telah dibangun oleh kandidat.',
    '3. "manualVerificationItems": daftar hal konkret yang perlu diverifikasi secara manual oleh recruiter saat membuka repositori.',
    "",
    `URL Repositori: ${input.repositoryUrl}`,
    `Ringkasan Kandidat:\n${input.candidateSummary}`,
    "",
    readmeSection,
  ].join("\n");
}

function extractGeminiText(payload: unknown): string {
  if (typeof payload !== "object" || payload === null) {
    throw new Error("Struktur respons Gemini tidak valid");
  }

  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new Error("Gemini tidak mengembalikan kandidat jawaban");
  }

  const first = candidates[0];
  if (typeof first !== "object" || first === null) {
    throw new Error("Kandidat jawaban Gemini kosong");
  }

  const content = (first as { content?: unknown }).content;
  const parts =
    typeof content === "object" && content !== null
      ? (content as { parts?: unknown }).parts
      : null;

  if (!Array.isArray(parts)) {
    throw new Error("Bagian teks jawaban Gemini tidak ditemukan");
  }

  const combinedText = parts
    .map((part) => {
      if (typeof part === "object" && part !== null && "text" in part) {
        if ((part as { thought?: unknown }).thought === true) return "";
        const text = (part as { text?: unknown }).text;
        return typeof text === "string" ? text : "";
      }
      return "";
    })
    .join("")
    .trim();

  if (!combinedText) {
    throw new Error("Teks jawaban Gemini kosong");
  }

  return combinedText;
}

async function requestGeminiSummary(
  prompt: string,
  config: { apiKey: string; model: string; signal: AbortSignal },
): Promise<LlmSummaryOutput> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    signal: config.signal,
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": config.apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API gagal dengan HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  const rawText = extractGeminiText(payload);
  return parseLlmSummaryJson(rawText);
}

/**
 * API #9 — Ambil ringkasan AI dari cache DB tanpa memanggil LLM.
 */
export async function getSubmissionAiSummary(
  submissionId: string,
  recruiterId: string,
): Promise<AiSummaryDto | null> {
  await assertSubmissionRecruiter(submissionId, recruiterId);

  const cached = await findAiSummaryBySubmissionId(submissionId);
  return cached ? formatAiSummaryDto(cached) : null;
}

/**
 * API #10 — Buat atau buat ulang ringkasan AI dengan timeout 8 detik,
 * maks 1 retry, dan fallback aman ke teks asli kandidat saat gagal.
 */
export async function generateSubmissionAiSummary(
  submissionId: string,
  recruiterId: string,
  options: GenerateAiSummaryBody,
): Promise<AiSummaryResult> {
  const submission = await assertSubmissionRecruiter(submissionId, recruiterId);

  // 1. Jika tidak diminta regenerate dan cache sudah ada, langsung kembalikan cache DB
  if (!options.regenerate) {
    const existing = await findAiSummaryBySubmissionId(submission.id);
    if (existing) {
      return {
        available: true,
        cached: true,
        summary: formatAiSummaryDto(existing),
        candidateSummary: submission.summary,
        repositoryUrl: submission.repositoryUrl,
      };
    }
  }

  // 2. Simulasi kegagalan deterministik (untuk demo/pengujian fallback)
  if (options.simulateFailure || process.env.AI_FORCE_FAIL === "true") {
    return {
      available: false,
      cached: false,
      summary: null,
      fallbackReason:
        "Layanan AI sedang tidak tersedia (mode simulasi fallback). Gunakan ringkasan asli kandidat untuk melanjutkan penilaian.",
      candidateSummary: submission.summary,
      repositoryUrl: submission.repositoryUrl,
    };
  }

  // 3. Cek API key sebelum memanggil Gemini
  const apiKey = process.env.AI_PROVIDER_API_KEY?.trim();
  if (isMissingOrPlaceholderKey(apiKey)) {
    return {
      available: false,
      cached: false,
      summary: null,
      fallbackReason:
        "Layanan AI belum dikonfigurasi. Gunakan ringkasan asli kandidat untuk melanjutkan penilaian.",
      candidateSummary: submission.summary,
      repositoryUrl: submission.repositoryUrl,
    };
  }

  const model = process.env.AI_MODEL?.trim() || DEFAULT_AI_MODEL;
  const timeoutMs = readIntEnv("AI_TIMEOUT_MS", DEFAULT_TIMEOUT_MS, 100);
  const maxRetries = readIntEnv("AI_MAX_RETRIES", DEFAULT_MAX_RETRIES, 0);

  // 4. Ambil README (best-effort) lalu panggil Gemini dengan timeout & retry
  const readme = await fetchRepositoryReadme(submission.repositoryUrl);
  const prompt = buildSummaryPrompt({
    repositoryUrl: submission.repositoryUrl,
    candidateSummary: submission.summary,
    readmeText: readme.text,
  });

  try {
    const llmOutput = await executeWithTimeoutAndRetry(
      (signal) => requestGeminiSummary(prompt, { apiKey: apiKey!, model, signal }),
      { timeoutMs, maxRetries },
    );

    const saved = await upsertAiSummary({
      submissionId: submission.id,
      mentionedStack: llmOutput.mentionedStack,
      claimedFeatures: llmOutput.claimedFeatures,
      manualVerificationItems: llmOutput.manualVerificationItems,
      sourceReadmeFetched: readme.fetched,
      modelUsed: model,
    });

    return {
      available: true,
      cached: false,
      summary: formatAiSummaryDto(saved),
      candidateSummary: submission.summary,
      repositoryUrl: submission.repositoryUrl,
    };
  } catch (error: unknown) {
    console.error("[ai-summary] Gagal membuat ringkasan AI:", error);

    return {
      available: false,
      cached: false,
      summary: null,
      fallbackReason:
        "Layanan AI melebihi batas waktu atau tidak tersedia saat ini. Gunakan ringkasan asli kandidat untuk melanjutkan penilaian.",
      candidateSummary: submission.summary,
      repositoryUrl: submission.repositoryUrl,
    };
  }
}