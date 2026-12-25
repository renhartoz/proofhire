"use client";

import { useEffect, useState } from "react";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import type { AiSummaryDto } from "@/lib/ai-summary-utils";

interface AiSummaryPostResponse {
  available: boolean;
  cached: boolean;
  summary: AiSummaryDto | null;
  fallbackReason?: string;
  candidateSummary: string;
  repositoryUrl: string;
}

type PanelStatus = "checking" | "idle" | "generating" | "ready" | "fallback";

interface AiSummaryPanelProps {
  submissionId: string;
}

function formatGeneratedDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);

  const formattedTime = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(":", ".");

  return `Dibuat ${formattedDate}, ${formattedTime}`;
}

export function AiSummaryPanel({ submissionId }: AiSummaryPanelProps) {
  const [status, setStatus] = useState<PanelStatus>("checking");
  const [summary, setSummary] = useState<AiSummaryDto | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);

  // Ambil cache ringkasan AI saat panel dibuka (tanpa memanggil LLM)
  useEffect(() => {
    let cancelled = false;

    apiFetch<AiSummaryDto | null>(`/api/submissions/${submissionId}/ai-summary`)
      .then((cached) => {
        if (cancelled) return;
        if (cached) {
          setSummary(cached);
          setStatus("ready");
        } else {
          setSummary(null);
          setStatus("idle");
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setSummary(null);
        setFallbackReason(
          error instanceof ApiClientError
            ? error.message
            : "Gagal memuat cache ringkasan AI.",
        );
        setStatus("fallback");
      });

    return () => {
      cancelled = true;
    };
  }, [submissionId]);

  const handleGenerate = async (regenerate: boolean) => {
    if (status === "generating") return;

    setStatus("generating");
    setFallbackReason(null);

    try {
      const result = await apiFetch<AiSummaryPostResponse>(
        `/api/submissions/${submissionId}/ai-summary`,
        {
          method: "POST",
          body: JSON.stringify({ regenerate }),
        },
      );

      if (result.available && result.summary) {
        setSummary(result.summary);
        setStatus("ready");
      } else {
        setSummary(null);
        setFallbackReason(result.fallbackReason ?? null);
        setStatus("fallback");
      }
    } catch (error: unknown) {
      setSummary(null);
      setFallbackReason(
        error instanceof ApiClientError
          ? error.message
          : "Layanan AI tidak dapat dihubungi.",
      );
      setStatus("fallback");
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-zinc-200/80 bg-white p-5">
      {/* Header Panel */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">AI summary</h3>
          {status === "generating" && (
            <p className="mt-0.5 text-xs text-zinc-500">Generating summary...</p>
          )}
          {status === "checking" && (
            <p className="mt-0.5 text-xs text-zinc-500">Memeriksa ringkasan tersimpan...</p>
          )}
        </div>

        {(status === "ready" || status === "fallback") && (
          <button
            type="button"
            onClick={() => void handleGenerate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M21 12a9 9 0 11-2.64-6.36M21 3v6h-6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Regenerate</span>
          </button>
        )}
      </div>

      {/* State 1: Belum dibuat */}
      {status === "idle" && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => void handleGenerate(false)}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
          >
            <svg
              className="h-3.5 w-3.5 text-zinc-500"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Generate summary</span>
          </button>
        </div>
      )}

      {/* State 2: Loading / Skeleton */}
      {(status === "checking" || status === "generating") && (
        <div className="mt-4 animate-pulse space-y-3" aria-busy="true">
          <div className="h-2.5 w-16 rounded bg-zinc-200/80" />
          <div className="flex flex-wrap gap-2">
            <div className="h-6 w-12 rounded-md bg-zinc-200/80" />
            <div className="h-6 w-16 rounded-md bg-zinc-200/80" />
            <div className="h-6 w-20 rounded-md bg-zinc-200/80" />
          </div>
          <div className="space-y-2 pt-1">
            <div className="h-2.5 w-24 rounded bg-zinc-200/80" />
            <div className="h-2.5 w-5/6 rounded bg-zinc-200/80" />
            <div className="h-2.5 w-4/6 rounded bg-zinc-200/80" />
            <div className="h-2.5 w-3/6 rounded bg-zinc-200/80" />
          </div>
        </div>
      )}

      {/* State 3: Berhasil / Cache Tersedia */}
      {status === "ready" && summary && (
        <div className="mt-4 space-y-4">
          {/* Tech stack */}
          <div>
            <p className="text-xs font-medium text-zinc-500">Tech stack</p>
            {summary.mentionedStack.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {summary.mentionedStack.map((stack) => (
                  <span
                    key={stack}
                    className="rounded-md border border-zinc-200/80 bg-zinc-50 px-2.5 py-0.5 text-xs font-medium text-zinc-700"
                  >
                    {stack}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-zinc-400">Tidak disebutkan secara eksplisit.</p>
            )}
          </div>

          {/* Claimed features */}
          <div>
            <p className="text-xs font-medium text-zinc-500">Claimed features</p>
            {summary.claimedFeatures.length > 0 ? (
              <ul className="mt-1.5 space-y-1 text-sm text-zinc-700">
                {summary.claimedFeatures.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-zinc-400">Belum ada klaim fitur terdeteksi.</p>
            )}
          </div>

          {/* Perlu diverifikasi */}
          <div>
            <p className="text-xs font-medium text-zinc-500">Perlu diverifikasi</p>
            {summary.manualVerificationItems.length > 0 ? (
              <ul className="mt-1.5 space-y-1 text-sm text-zinc-700">
                {summary.manualVerificationItems.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-zinc-400">Tidak ada catatan verifikasi khusus.</p>
            )}
          </div>

          {/* Footer timestamp & sumber README */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-[11px] text-zinc-400">
            <span>{formatGeneratedDate(summary.generatedAt)}</span>
            {!summary.sourceReadmeFetched && (
              <span>Disusun dari ringkasan kandidat (README tidak dapat diakses)</span>
            )}
          </div>
        </div>
      )}

      {/* State 4: Fallback saat AI gagal */}
      {status === "fallback" && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-red-300 text-[10px] font-bold">
            !
          </span>
          <div>
            <p className="font-medium">AI summary tidak tersedia.</p>
            {fallbackReason && (
              <p className="mt-0.5 text-red-600/90">{fallbackReason}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}