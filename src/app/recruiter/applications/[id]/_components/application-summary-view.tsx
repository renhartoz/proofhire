"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RecruiterSidebar } from "@/app/recruiter/challenges/new/components/recruiter-sidebar";
import { ApiClientError, apiFetch } from "@/lib/api-client";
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

const STATUS_BADGE_MAP: Record<
  ClientApplicationStatus,
  { label: string; className: string }
> = {
  BERJALAN: {
    label: "Berjalan",
    className: "border border-amber-200/80 bg-amber-50 text-amber-700",
  },
  GUGUR: {
    label: "Gugur",
    className: "border border-red-200/80 bg-red-50 text-red-700",
  },
  DITERIMA: {
    label: "Diterima",
    className: "border border-emerald-200/80 bg-emerald-50 text-emerald-700",
  },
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
  return value.toFixed(1).endsWith(".0")
    ? value.toFixed(1)
    : value.toFixed(2);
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
  const style = STATUS_BADGE_MAP[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

function StageCard({ stage }: { stage: StageSummaryItem }) {
  const { assessment, submission } = stage;

  if (!stage.isUnlocked && !assessment && !submission) {
    return (
      <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/70 px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-zinc-400">Tahap {stage.order}</p>
            <p className="mt-0.5 text-sm font-medium text-zinc-500">
              {stage.name}
            </p>
          </div>
          <span className="text-xs font-medium text-zinc-400">
            Belum dibuka
          </span>
        </div>
      </div>
    );
  }

  const safeRepoHref = submission
    ? getSafeRepositoryHref(submission.repositoryUrl)
    : null;

  return (
    <article className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_12px_36px_-28px_rgba(24,24,27,0.3)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-zinc-500">Tahap {stage.order}</p>
          <h3 className="mt-0.5 text-base font-semibold text-zinc-900">
            {stage.name}
          </h3>
        </div>

        {assessment ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="text-right">
              <span className="text-xl font-semibold tracking-tight text-zinc-900">
                {formatScore(assessment.totalScore)}
              </span>
              <span className="ml-1 text-xs text-zinc-400">
                /100 · Minimum {formatScore(stage.passThreshold)}
              </span>
            </div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                assessment.passed
                  ? "border border-emerald-200/80 bg-emerald-50 text-emerald-700"
                  : "border border-red-200/80 bg-red-50 text-red-700"
              }`}
            >
              {assessment.passed ? "Lulus" : "Tidak lulus"}
            </span>
          </div>
        ) : (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
              stage.progressStatus === "MENUNGGU_PENILAIAN"
                ? "border border-amber-200/80 bg-amber-50 text-amber-700"
                : "border border-zinc-200 bg-zinc-100 text-zinc-600"
            }`}
          >
            {stage.progressStatus === "MENUNGGU_PENILAIAN"
              ? "Menunggu penilaian"
              : "Belum kirim karya"}
          </span>
        )}
      </div>

      {assessment && (
        <div className="mt-4 overflow-x-auto border-t border-zinc-100 pt-3">
          <table className="w-full min-w-[420px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-100 text-zinc-500">
                <th className="py-2 pr-3 font-medium">Kriteria</th>
                <th className="px-3 py-2 text-right font-medium">Bobot</th>
                <th className="px-3 py-2 text-right font-medium">Nilai</th>
                <th className="py-2 pl-3 text-right font-medium">Min. score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {assessment.criteriaScores.map((item) => (
                <tr key={item.criterionId}>
                  <td className="py-2.5 pr-3 text-sm text-zinc-800">
                    {item.criterionName}
                    {item.qualitativeFeedback && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {item.qualitativeFeedback}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right text-zinc-600">
                    {item.weight}%
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {item.belowMinimum ? (
                      <span className="inline-flex items-center justify-end gap-1 font-semibold text-red-600">
                        <svg
                          className="h-3.5 w-3.5 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <circle cx="12" cy="12" r="9" />
                          <path
                            d="M12 8v4m0 4h.01"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        {item.score}
                      </span>
                    ) : (
                      <span className="font-medium text-zinc-900">
                        {item.score}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right text-zinc-600">
                    {item.minScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3 text-xs">
            <p className="text-zinc-600">{assessment.decisionReason}</p>
            {assessment.qualitativeFeedback && (
              <div className="rounded-xl bg-zinc-50 px-3.5 py-2.5 text-zinc-700">
                <p className="text-[11px] font-medium text-zinc-500">
                  Umpan balik kandidat
                </p>
                <p className="mt-0.5 leading-relaxed">
                  {assessment.qualitativeFeedback}
                </p>
              </div>
            )}
            {assessment.notes && (
              <div className="rounded-xl border border-zinc-200/70 bg-white px-3.5 py-2.5 text-zinc-700">
                <p className="text-[11px] font-medium text-zinc-500">
                  Catatan internal recruiter
                </p>
                <p className="mt-0.5 leading-relaxed">{assessment.notes}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {!assessment && submission && (
        <div className="mt-4 space-y-2 border-t border-zinc-100 pt-3 text-xs">
          <div>
            <p className="text-zinc-500">Tautan repositori</p>
            {safeRepoHref ? (
              <a
                href={safeRepoHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 break-all text-zinc-900 underline underline-offset-4 hover:text-zinc-600"
              >
                {submission.repositoryUrl}
              </a>
            ) : (
              <p className="mt-0.5 break-all text-zinc-600">
                {submission.repositoryUrl}
              </p>
            )}
          </div>
          <p className="text-zinc-600">{submission.summary}</p>
        </div>
      )}
    </article>
  );
}

function AuditLogRow({ log }: { log: ClientAuditLogItem }) {
  const actorLabel =
    log.actorType === "SYSTEM"
      ? "Sistem"
      : (log.actor?.name ?? "Recruiter");
  const actionLabel = ACTION_LABEL_MAP[log.actionType];
  const stageChanged =
    log.fromStage && log.toStage && log.fromStage.id !== log.toStage.id;
  const statusChanged = log.fromStatus !== log.toStatus;

  return (
    <li className="py-4 first:pt-1 last:pb-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-500">
          <span className="font-semibold text-zinc-900">{actorLabel}</span>
          <span className="mx-1.5 text-zinc-300">·</span>
          <span>
            {actionLabel}
            {log.fromStage && !stageChanged ? ` (${log.fromStage.name})` : ""}
          </span>
        </p>
        <time
          dateTime={log.createdAt}
          className="text-[11px] text-zinc-400"
        >
          {formatTimestampWib(log.createdAt)}
        </time>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
        {statusChanged && (
          <>
            <StatusPill status={log.fromStatus} />
            <span className="text-zinc-400" aria-hidden="true">
              →
            </span>
            <StatusPill status={log.toStatus} />
          </>
        )}

        {stageChanged && log.fromStage && log.toStage && (
          <>
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-medium text-zinc-700">
              {log.fromStage.name}
            </span>
            <span className="text-zinc-400" aria-hidden="true">
              →
            </span>
            <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
              {log.toStage.name}
            </span>
          </>
        )}

        {!statusChanged && !stageChanged && (
          <StatusPill status={log.toStatus} />
        )}
      </div>

      <p className="mt-2 text-xs leading-relaxed text-zinc-600">{log.reason}</p>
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
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900 md:flex">
      <RecruiterSidebar
        activePath="/recruiter/assessments"
        userName={recruiterName}
      />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">
          {/* Header & Breadcrumb */}
          <header className="animate-rise flex flex-col gap-4 border-b border-zinc-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500"
              >
                <Link
                  href="/recruiter/assessments"
                  className="transition-colors hover:text-zinc-900"
                >
                  Penilaian karya
                </Link>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-zinc-700">
                  Ringkasan hasil penilaian
                </span>
              </nav>

              <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
                {initialData.candidate.name}
              </h1>
              <p className="mt-1.5 text-sm text-zinc-500">
                {initialData.challenge.title} · {initialData.challenge.position}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <StatusPill status={applicationStatus} />
              {applicationStatus === "GUGUR" && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFeedback(null);
                    setIsReactivateOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-900 shadow-sm transition-colors hover:bg-zinc-50"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      d="M3 12a9 9 0 1 0 3-6.7L3 8m0 0V3m0 5h5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Aktifkan kembali
                </button>
              )}
            </div>
          </header>

          {statusFeedback && (
            <div
              role="status"
              className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700"
            >
              <span>{statusFeedback}</span>
              <button
                type="button"
                onClick={() => setStatusFeedback(null)}
                className="text-emerald-700/70 transition-colors hover:text-emerald-900"
                aria-label="Tutup pemberitahuan"
              >
                ×
              </button>
            </div>
          )}

          {/* Konten Utama: Hasil per tahap + Audit log */}
          <div className="animate-rise-delayed mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Kolom Kiri: Hasil per tahap */}
            <section className="space-y-4 lg:col-span-7">
              <h2 className="text-sm font-semibold text-zinc-900">
                Hasil per tahap
              </h2>
              <div className="space-y-3">
                {initialData.stages.map((stage) => (
                  <StageCard key={stage.id} stage={stage} />
                ))}
              </div>
            </section>

            {/* Kolom Kanan: Audit log */}
            <section className="lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-zinc-900">
                  Audit log
                </h2>
                <button
                  type="button"
                  onClick={() => void handleRefreshAuditLogs()}
                  disabled={isRefreshingLogs}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-200/60 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <svg
                    className={`h-3.5 w-3.5 ${isRefreshingLogs ? "animate-spin" : ""}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {isRefreshingLogs ? "Memuat..." : "Muat ulang"}
                </button>
              </div>

              <div className="rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)]">
                {logsError && (
                  <div
                    role="alert"
                    className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                  >
                    <span>{logsError}</span>
                    <button
                      type="button"
                      onClick={() => void handleRefreshAuditLogs()}
                      className="shrink-0 font-semibold underline underline-offset-2"
                    >
                      Coba lagi
                    </button>
                  </div>
                )}

                {auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    Belum ada riwayat perubahan status pada lamaran ini.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {auditLogs.map((log) => (
                      <AuditLogRow key={log.id} log={log} />
                    ))}
                  </ul>
                )}
              </div>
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
    </div>
  );
}