"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  ExternalLink,
  History,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type {
  ApplicationSummaryData,
  AuditLogsApiResponse,
  ClientApplicationStatus,
  ClientAuditActionType,
  ClientAuditLogItem,
  ReactivateApiResponse,
  StageSummaryItem,
} from "../_types";
import { ReactivateModal } from "./reactivate-modal";

interface ApplicationSummaryViewProps {
  initialData: ApplicationSummaryData;
  recruiterName?: string;
}

const STATUS_LABEL_MAP: Record<ClientApplicationStatus, string> = {
  BERJALAN: "Berjalan",
  GUGUR: "Gugur",
  DITERIMA: "Diterima",
};

const STATUS_VARIANT_MAP: Record<
  ClientApplicationStatus,
  "warning" | "destructive" | "success"
> = {
  BERJALAN: "warning",
  GUGUR: "destructive",
  DITERIMA: "success",
};

const ACTION_LABEL_MAP: Record<ClientAuditActionType, string> = {
  ASSESSMENT: "Penilaian",
  STAGE_ADVANCE: "Perpindahan tahap",
  FINAL_DECISION: "Keputusan akhir",
  REACTIVATION: "Reaktivasi",
};

const wibDateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

function formatTimestampWib(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${wibDateFormatter.format(date)} WIB`;
}

function formatScore(value: number): string {
  return value.toFixed(2);
}

function getSafeRepositoryHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function StatusPill({ status }: { status: ClientApplicationStatus }) {
  return <Badge variant={STATUS_VARIANT_MAP[status]}>{STATUS_LABEL_MAP[status]}</Badge>;
}

function StageCard({ stage }: { stage: StageSummaryItem }) {
  const { assessment, submission } = stage;

  if (!stage.isUnlocked && !assessment && !submission) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/30 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Tahap {stage.order}</p>
            <p className="mt-0.5 text-sm font-medium text-muted-foreground">
              {stage.name}
            </p>
          </div>
          <span className="text-xs font-medium text-muted-foreground">Belum dibuka</span>
        </div>
      </div>
    );
  }

  const safeRepoHref = submission
    ? getSafeRepositoryHref(submission.repositoryUrl)
    : null;

  return (
    <Card size="sm" className="rounded-2xl">
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Tahap {stage.order}</p>
            <h3 className="mt-0.5 text-base font-semibold text-foreground">
              {stage.name}
            </h3>
          </div>

          {assessment ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="text-right">
                <span className="font-mono text-xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatScore(assessment.totalScore)}
                </span>
                <span className="ml-1 font-mono text-xs text-muted-foreground">
                  /100 · Minimum {formatScore(stage.passThreshold)}
                </span>
              </div>
              <Badge variant={assessment.passed ? "success" : "destructive"}>
                {assessment.passed ? "Lulus" : "Tidak lulus"}
              </Badge>
            </div>
          ) : (
            <Badge
              variant={
                stage.progressStatus === "MENUNGGU_PENILAIAN" ? "warning" : "secondary"
              }
            >
              {stage.progressStatus === "MENUNGGU_PENILAIAN"
                ? "Menunggu penilaian"
                : "Belum kirim karya"}
            </Badge>
          )}
        </div>

        {assessment && (
          <div className="space-y-3 border-t border-border pt-4">
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableCaption className="sr-only">
                  Rincian skor kriteria tahap {stage.name}
                </TableCaption>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col" className="text-xs">
                      Kriteria
                    </TableHead>
                    <TableHead scope="col" className="text-right text-xs">
                      Bobot
                    </TableHead>
                    <TableHead scope="col" className="text-right text-xs">
                      Nilai
                    </TableHead>
                    <TableHead scope="col" className="text-right text-xs">
                      Min. score
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assessment.criteriaScores.map((item) => (
                    <TableRow key={item.criterionId}>
                      <TableCell className="py-2.5 align-top whitespace-normal">
                        <span className="text-sm text-foreground">
                          {item.criterionName}
                        </span>
                        {item.qualitativeFeedback && (
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {item.qualitativeFeedback}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {item.weight}%
                      </TableCell>
                      <TableCell className="text-right">
                        {item.belowMinimum ? (
                          <span className="inline-flex items-center justify-end gap-1 font-mono text-sm font-semibold text-destructive-fg tabular-nums">
                            <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
                            {item.score}
                          </span>
                        ) : (
                          <span className="font-mono text-sm font-medium text-foreground tabular-nums">
                            {item.score}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-muted-foreground tabular-nums">
                        {item.minScore}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile stacked rows */}
            <ul className="space-y-2 md:hidden">
              {assessment.criteriaScores.map((item) => (
                <li
                  key={item.criterionId}
                  className="rounded-xl border border-border bg-background p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {item.criterionName}
                    </p>
                    {item.belowMinimum ? (
                      <Badge variant="destructive" className="shrink-0">
                        <TriangleAlert aria-hidden="true" className="size-3" />
                        Di bawah min.
                      </Badge>
                    ) : null}
                  </div>
                  {item.qualitativeFeedback && (
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.qualitativeFeedback}
                    </p>
                  )}
                  <dl className="mt-2 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                    <div>
                      <dt className="text-muted-foreground">Bobot</dt>
                      <dd className="font-medium text-foreground">{item.weight}%</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Nilai</dt>
                      <dd
                        className={cn(
                          "font-medium",
                          item.belowMinimum ? "text-destructive-fg" : "text-foreground"
                        )}
                      >
                        {item.score}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Min.</dt>
                      <dd className="font-medium text-foreground">{item.minScore}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <p className="text-muted-foreground">{assessment.decisionReason}</p>
              {assessment.qualitativeFeedback && (
                <div className="rounded-xl bg-muted/50 px-3.5 py-2.5 text-foreground/85">
                  <p className="text-xs font-medium text-muted-foreground">
                    Umpan balik kandidat
                  </p>
                  <p className="mt-0.5 leading-relaxed">{assessment.qualitativeFeedback}</p>
                </div>
              )}
              {assessment.notes && (
                <div className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-foreground/85">
                  <p className="text-xs font-medium text-muted-foreground">
                    Catatan internal recruiter
                  </p>
                  <p className="mt-0.5 leading-relaxed">{assessment.notes}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {!assessment && submission && (
          <div className="space-y-3 border-t border-border pt-4 text-xs">
            <div>
              <p className="text-muted-foreground">Tautan repositori</p>
              {safeRepoHref ? (
                <a
                  href={safeRepoHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-start gap-1 rounded-sm break-all text-brand underline underline-offset-4 outline-none hover:text-brand/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  <span>{submission.repositoryUrl}</span>
                  <ExternalLink aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                </a>
              ) : (
                <p className="mt-0.5 break-all text-muted-foreground">
                  {submission.repositoryUrl}
                </p>
              )}
            </div>
            <p className="leading-relaxed text-foreground/80">{submission.summary}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AuditLogRow({ log }: { log: ClientAuditLogItem }) {
  const actorLabel =
    log.actorType === "SYSTEM" ? "Sistem" : (log.actor?.name ?? "Recruiter");
  const actionLabel = ACTION_LABEL_MAP[log.actionType];
  const stageChanged =
    log.fromStage && log.toStage && log.fromStage.id !== log.toStage.id;
  const statusChanged = log.fromStatus !== log.toStatus;

  return (
    <li className="py-4 first:pt-1 last:pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{actorLabel}</span>
          <span className="mx-1.5 text-border">·</span>
          <span>
            {actionLabel}
            {log.fromStage && !stageChanged ? ` (${log.fromStage.name})` : ""}
          </span>
        </p>
        <time
          dateTime={log.createdAt}
          className="font-mono text-[11px] text-muted-foreground tabular-nums"
        >
          {formatTimestampWib(log.createdAt)}
        </time>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
        {statusChanged && (
          <>
            <StatusPill status={log.fromStatus} />
            <span className="text-muted-foreground" aria-hidden="true">
              →
            </span>
            <StatusPill status={log.toStatus} />
          </>
        )}

        {stageChanged && log.fromStage && log.toStage && (
          <>
            <Badge variant="outline">{log.fromStage.name}</Badge>
            <span className="text-muted-foreground" aria-hidden="true">
              →
            </span>
            <Badge variant="success">{log.toStage.name}</Badge>
          </>
        )}

        {!statusChanged && !stageChanged && <StatusPill status={log.toStatus} />}
      </div>

      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{log.reason}</p>
    </li>
  );
}

export function ApplicationSummaryView({
  initialData,
  recruiterName,
}: ApplicationSummaryViewProps) {
  const router = useRouter();
  const [applicationStatus, setApplicationStatus] =
    useState<ClientApplicationStatus>(initialData.status);
  const [auditLogs, setAuditLogs] = useState<ClientAuditLogItem[]>(
    initialData.auditLogs,
  );
  const [isRefreshingLogs, setIsRefreshingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [isReactivateOpen, setIsReactivateOpen] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const assessedStageCount = initialData.stages.filter(
    (stage) => stage.assessment !== null,
  ).length;
  const passedStageCount = initialData.stages.filter(
    (stage) => stage.assessment?.passed === true,
  ).length;

  const handleRefreshAuditLogs = async () => {
    if (isRefreshingLogs) return;
    setIsRefreshingLogs(true);
    setLogsError(null);

    try {
      const response = await apiFetch<AuditLogsApiResponse>(
        `/api/applications/${initialData.applicationId}/audit-logs`,
      );
      setAuditLogs(response.logs);
      setApplicationStatus(response.applicationStatus);
    } catch (error: unknown) {
      const message =
        error instanceof ApiClientError && error.message
          ? error.message
          : "Gagal memuat audit log. Coba lagi.";
      setLogsError(message);
    } finally {
      setIsRefreshingLogs(false);
    }
  };

  const handleReactivationSuccess = (result: ReactivateApiResponse) => {
    setApplicationStatus(result.status);
    setAuditLogs((prev) => [
      result.auditLog,
      ...prev.filter((item) => item.id !== result.auditLog.id),
    ]);
    setIsReactivateOpen(false);
    setLogsError(null);
    setStatusFeedback(
      "Status lamaran berhasil diaktifkan kembali menjadi Berjalan.",
    );
    router.refresh();
  };

  return (
    <AppShell role="RECRUITER" userName={recruiterName}>
      <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          {/* Header & Breadcrumb */}
          <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
              >
                <Link
                  href="/recruiter/assessments"
                  className="rounded-sm outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Penilaian karya
                </Link>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-foreground">
                  Ringkasan hasil penilaian
                </span>
              </nav>

              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {initialData.candidate.name}
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {initialData.challenge.title} · {initialData.challenge.position}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <StatusPill status={applicationStatus} />
              {applicationStatus === "GUGUR" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setStatusFeedback(null);
                    setIsReactivateOpen(true);
                  }}
                >
                  <RotateCcw aria-hidden="true" className="size-4" />
                  Aktifkan kembali
                </Button>
              )}
            </div>
          </header>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-start justify-between rounded-2xl border border-border bg-card p-5">
              <div>
                <p className="text-sm text-muted-foreground">Tahap dinilai</p>
                <p className="mt-3 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {assessedStageCount}
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-muted text-brand">
                <ClipboardCheck aria-hidden="true" className="size-5" />
              </div>
            </div>

            <div className="flex items-start justify-between rounded-2xl border border-border bg-card p-5">
              <div>
                <p className="text-sm text-muted-foreground">Tahap lulus</p>
                <p className="mt-3 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {passedStageCount}
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-success-bg text-success-fg">
                <CheckCircle2 aria-hidden="true" className="size-5" />
              </div>
            </div>

            <div className="flex items-start justify-between rounded-2xl border border-border bg-card p-5">
              <div>
                <p className="text-sm text-muted-foreground">Audit log</p>
                <p className="mt-3 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {auditLogs.length}
                </p>
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <History aria-hidden="true" className="size-5" />
              </div>
            </div>
          </div>

          {statusFeedback && (
            <Alert variant="success" role="status" className="mt-5 pr-14">
              <AlertDescription className="text-success-fg">
                {statusFeedback}
              </AlertDescription>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setStatusFeedback(null)}
                aria-label="Tutup pemberitahuan"
                className="absolute top-1 right-1 text-success-fg hover:bg-success-bg hover:text-success-fg"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </Alert>
          )}

          {/* Konten Utama: Hasil per tahap + Audit log */}
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Kolom Kiri: Hasil per tahap */}
            <section className="space-y-4 lg:col-span-7">
              <h2 className="text-base font-semibold text-foreground">Hasil per tahap</h2>
              <div className="space-y-3">
                {initialData.stages.map((stage) => (
                  <StageCard key={stage.id} stage={stage} />
                ))}
              </div>
            </section>

            {/* Kolom Kanan: Audit log */}
            <section className="lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-foreground">Audit log</h2>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => void handleRefreshAuditLogs()}
                  disabled={isRefreshingLogs}
                  className="h-10"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={cn("size-3.5", isRefreshingLogs && "animate-spin")}
                  />
                  {isRefreshingLogs ? "Memuat..." : "Muat ulang"}
                </Button>
              </div>

              <Card className="rounded-2xl">
                <CardContent>
                  {logsError && (
                    <Alert variant="destructive" className="mb-3">
                      <CircleAlert aria-hidden="true" />
                      <AlertDescription className="flex items-center justify-between gap-3 text-destructive-fg">
                        <span>{logsError}</span>
                        <button
                          type="button"
                          onClick={() => void handleRefreshAuditLogs()}
                          className="shrink-0 rounded-sm font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                          Coba lagi
                        </button>
                      </AlertDescription>
                    </Alert>
                  )}

                  {auditLogs.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">
                      Belum ada riwayat perubahan status pada lamaran ini.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {auditLogs.map((log) => (
                        <AuditLogRow key={log.id} log={log} />
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </section>
          </div>
        </div>
      </main>

      <ReactivateModal
        open={isReactivateOpen}
        applicationId={initialData.applicationId}
        onClose={() => setIsReactivateOpen(false)}
        onSuccess={handleReactivationSuccess}
      />
    </AppShell>
  );
}
