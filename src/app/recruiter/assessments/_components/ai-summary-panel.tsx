"use client";

import { RefreshCw, Sparkles, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
    <section
      aria-label="Ringkasan AI"
      className="mt-6 rounded-xl border border-border bg-background/60 p-4 sm:p-5"
    >
      {/* Header Panel */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-brand-muted text-brand">
              <Sparkles aria-hidden="true" className="size-4" />
            </span>
            <h3 className="text-sm font-semibold text-foreground">AI summary</h3>
            <Badge variant="outline" className="border-brand-border bg-brand-muted text-brand">
              Informatif
            </Badge>
          </div>
          {status === "generating" && (
            <p className="mt-1 text-xs text-muted-foreground">Membuat ringkasan...</p>
          )}
          {status === "checking" && (
            <p className="mt-1 text-xs text-muted-foreground">
              Memeriksa ringkasan tersimpan...
            </p>
          )}
        </div>

        {(status === "ready" || status === "fallback") && (
          <Button
            type="button"
            variant="outline"
            className="h-10"
            onClick={() => void handleGenerate(true)}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            <span>Regenerate</span>
          </Button>
        )}
      </div>

      {/* State 1: Belum dibuat */}
      {status === "idle" && (
        <div className="mt-3">
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl"
            onClick={() => void handleGenerate(false)}
          >
            <Sparkles aria-hidden="true" className="size-3.5" />
            <span>Generate summary</span>
          </Button>
        </div>
      )}

      {/* State 2: Loading / Skeleton */}
      {(status === "checking" || status === "generating") && (
        <div className="mt-4 space-y-3" aria-busy="true">
          <Skeleton className="h-3 w-16" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-12 rounded-full" />
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="space-y-2 pt-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-4/6" />
            <Skeleton className="h-3 w-3/6" />
          </div>
        </div>
      )}

      {/* State 3: Berhasil / Cache Tersedia */}
      {status === "ready" && summary && (
        <div className="mt-4 space-y-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Tech stack</p>
            {summary.mentionedStack.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {summary.mentionedStack.map((stack) => (
                  <Badge key={stack} variant="outline">
                    {stack}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Tidak disebutkan secara eksplisit.
              </p>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">Claimed features</p>
            {summary.claimedFeatures.length > 0 ? (
              <ul className="mt-1.5 space-y-1 text-sm text-foreground/85">
                {summary.claimedFeatures.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-brand" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Belum ada klaim fitur terdeteksi.
              </p>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Perlu diverifikasi
            </p>
            {summary.manualVerificationItems.length > 0 ? (
              <ul className="mt-1.5 space-y-1 text-sm text-foreground/85">
                {summary.manualVerificationItems.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-brand" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-muted-foreground">
                Tidak ada catatan verifikasi khusus.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
            <span>{formatGeneratedDate(summary.generatedAt)}</span>
            {!summary.sourceReadmeFetched && (
              <span>Disusun dari ringkasan kandidat (README tidak dapat diakses)</span>
            )}
          </div>
        </div>
      )}

      {/* State 4: Fallback saat AI gagal */}
      {status === "fallback" && (
        <Alert variant="destructive" className="mt-3">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>AI summary tidak tersedia.</AlertTitle>
          {fallbackReason ? (
            <AlertDescription className="text-destructive-fg/90">
              {fallbackReason}
            </AlertDescription>
          ) : null}
        </Alert>
      )}
    </section>
  );
}
