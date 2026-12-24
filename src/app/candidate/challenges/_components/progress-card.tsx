"use client";

import type { FormEvent } from "react";
import type {
  CandidateApplicationStatus,
  CandidateProgressData,
  ProgressStageItem,
} from "../_lib/challenge-adapter";
import type { SubmissionDraft, SubmissionFieldErrors } from "./application-action-card";

interface ProgressCardProps {
  progress: CandidateProgressData | null;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  draft: SubmissionDraft;
  onDraftChange: (nextDraft: SubmissionDraft) => void;
  onSubmitWork: () => void;
  isSubmitting: boolean;
  submitBannerError: string | null;
  fieldErrors: SubmissionFieldErrors;
}

function formatSubmittedDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function ApplicationStatusPill({ status }: { status: CandidateApplicationStatus }) {
  if (status === "GUGUR") {
    return (
      <span className="inline-flex items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-600">
        Gugur
      </span>
    );
  }

  if (status === "DITERIMA") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
        Diterima
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
      Berjalan
    </span>
  );
}

function StageRightBadge({ stage }: { stage: ProgressStageItem }) {
  if (stage.result === "LOLOS") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
        Lolos
      </span>
    );
  }

  if (stage.result === "TIDAK_LOLOS") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-red-200/80 bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-600">
        Tidak lolos
      </span>
    );
  }

  if (stage.notContinued) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-500">
        Tidak dilanjutkan
      </span>
    );
  }

  if (stage.label === "TERKUNCI" || stage.progress === null) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-500">
        Terkunci
      </span>
    );
  }

  if (stage.progress === "MENUNGGU_PENILAIAN") {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
        Menunggu penilaian
      </span>
    );
  }

  return (
    <span className="inline-flex shrink-0 items-center rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
      Belum kirim karya
    </span>
  );
}

function StageTimelineIcon({ stage }: { stage: ProgressStageItem }) {
  if (stage.result === "LOLOS") {
    return (
      <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white">
        <svg
          aria-hidden="true"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          viewBox="0 0 24 24"
        >
          <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }

  if (stage.result === "TIDAK_LOLOS") {
    return (
      <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-red-200 bg-red-50 text-red-500">
        <svg
          aria-hidden="true"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path d="M16 8 8 16M8 8l8 8" strokeLinecap="round" />
        </svg>
      </span>
    );
  }

  if (stage.label === "AKTIF") {
    return (
      <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-zinc-900 bg-white text-[11px] font-semibold text-zinc-900">
        {stage.order}
      </span>
    );
  }

  return (
    <span className="relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-400">
      <svg
        aria-hidden="true"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        viewBox="0 0 24 24"
      >
        <rect height="11" rx="2" width="14" x="5" y="10" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function ProgressCard({
  progress,
  isLoading,
  hasError,
  onRetry,
  draft,
  onDraftChange,
  onSubmitWork,
  isSubmitting,
  submitBannerError,
  fieldErrors,
}: ProgressCardProps) {
  if (isLoading && !progress) {
    return (
      <section
        aria-label="Memuat progress"
        className="rounded-2xl border border-zinc-200/80 bg-white p-5 sm:p-6"
      >
        <div className="space-y-2">
          <div className="h-4 w-24 animate-pulse rounded bg-zinc-100" />
          <div className="h-3 w-32 animate-pulse rounded bg-zinc-100" />
        </div>
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((row) => (
            <div className="flex items-center gap-3" key={row}>
              <div className="h-6 w-6 shrink-0 animate-pulse rounded-full bg-zinc-100" />
              <div className="h-3.5 w-32 animate-pulse rounded bg-zinc-100" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (hasError && !progress) {
    return (
      <section className="flex flex-col items-center justify-center rounded-2xl border border-zinc-200/80 bg-white px-6 py-12 text-center">
        <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full text-zinc-500">
          <svg
            aria-hidden="true"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4.5" strokeLinecap="round" />
            <circle cx="12" cy="16" fill="currentColor" r="0.75" stroke="none" />
          </svg>
        </div>
        <h3 className="text-sm font-semibold text-zinc-900">Gagal memuat progress</h3>
        <p className="mt-1 text-xs text-zinc-500">Terjadi kesalahan saat mengambil data.</p>
        <button
          className="mt-4 cursor-pointer rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
          onClick={onRetry}
          type="button"
        >
          Coba lagi
        </button>
      </section>
    );
  }

  if (!progress) {
    return null;
  }

  // Kotak Feedback hanya ditampilkan pada tahap terakhir (order tertinggi) yang berstatus DINILAI
  let latestAssessedOrder = -1;
  for (const item of progress.stages) {
    if (item.progress === "DINILAI" && item.feedback && item.feedback.length > 0) {
      if (item.order > latestAssessedOrder) {
        latestAssessedOrder = item.order;
      }
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmitWork();
  }

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">Progress</h3>
          <p className="mt-0.5 text-xs text-zinc-500">
            Tahap {progress.position.current} dari {progress.position.total}
          </p>
        </div>
        <ApplicationStatusPill status={progress.application.status} />
      </div>

      <div className="mt-5">
        {progress.stages.map((stage, index) => {
          const isLast = index === progress.stages.length - 1;
          const isLockedOrAbandoned = stage.label === "TERKUNCI" || stage.notContinued;
          const showSubmittedTimestamp =
            stage.progress === "MENUNGGU_PENILAIAN" && stage.submittedAt !== null;
          const showInlineForm = stage.label === "AKTIF" && progress.activeStage.canSubmit;
          const showFeedbackBox =
            stage.order === latestAssessedOrder &&
            stage.progress === "DINILAI" &&
            stage.feedback !== null &&
            stage.feedback.length > 0;

          return (
            <div className="relative flex gap-3.5" key={stage.id}>
              <div className="flex flex-col items-center">
                <StageTimelineIcon stage={stage} />
                {!isLast ? <div className="my-1 w-px flex-1 bg-zinc-200" /> : null}
              </div>

              <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-5"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className={`text-[11px] ${
                        isLockedOrAbandoned ? "text-zinc-400" : "text-zinc-500"
                      }`}
                    >
                      Tahap {stage.order}
                    </p>
                    <p
                      className={`text-[13px] font-medium ${
                        isLockedOrAbandoned ? "text-zinc-400" : "text-zinc-900"
                      }`}
                    >
                      {stage.name}
                    </p>
                  </div>
                  <StageRightBadge stage={stage} />
                </div>

                {showSubmittedTimestamp && stage.submittedAt ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    Karya terkirim {formatSubmittedDate(stage.submittedAt)}
                  </p>
                ) : null}

                {showFeedbackBox && stage.feedback ? (
                  <div className="mt-3 rounded-xl border border-zinc-200/70 bg-zinc-50/70 p-3.5 sm:p-4">
                    <p className="text-[11px] font-medium text-zinc-500">Feedback</p>
                    <div className="mt-2.5 space-y-2">
                      {stage.feedback.map((item) => (
                        <div
                          className="flex items-center justify-between gap-4 text-xs"
                          key={item.dimension}
                        >
                          <span className="text-zinc-700">{item.dimension}</span>
                          <span className="shrink-0 font-medium text-zinc-900">{item.level}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {showInlineForm ? (
                  <div className="mt-3">
                    {submitBannerError ? (
                      <div
                        className="mb-3 flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-600"
                        role="alert"
                      >
                        <svg
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.75}
                          viewBox="0 0 24 24"
                        >
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 8v4.5" strokeLinecap="round" />
                          <circle cx="12" cy="16" fill="currentColor" r="0.75" stroke="none" />
                        </svg>
                        <span>{submitBannerError}</span>
                      </div>
                    ) : null}

                    <form className="space-y-3.5" noValidate onSubmit={handleFormSubmit}>
                      <div>
                        <label
                          className="block text-xs font-medium text-zinc-800"
                          htmlFor="progress-repository-url"
                        >
                          Tautan repositori
                        </label>
                        <input
                          aria-describedby={
                            fieldErrors.repositoryUrl
                              ? "progress-repository-url-error"
                              : undefined
                          }
                          aria-invalid={Boolean(fieldErrors.repositoryUrl)}
                          className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2 text-[13px] text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none ${
                            fieldErrors.repositoryUrl
                              ? "border-red-400 focus:border-red-500"
                              : "border-zinc-200 focus:border-zinc-900"
                          }`}
                          disabled={isSubmitting}
                          id="progress-repository-url"
                          name="repositoryUrl"
                          onChange={(event) =>
                            onDraftChange({ ...draft, repositoryUrl: event.target.value })
                          }
                          placeholder="https://github.com/username/repositori"
                          type="url"
                          value={draft.repositoryUrl}
                        />
                        {fieldErrors.repositoryUrl ? (
                          <p
                            className="mt-1 text-xs text-red-600"
                            id="progress-repository-url-error"
                          >
                            {fieldErrors.repositoryUrl}
                          </p>
                        ) : null}
                      </div>

                      <div>
                        <label
                          className="block text-xs font-medium text-zinc-800"
                          htmlFor="progress-summary"
                        >
                          Ringkasan singkat
                        </label>
                        <textarea
                          aria-describedby={
                            fieldErrors.summary ? "progress-summary-error" : undefined
                          }
                          aria-invalid={Boolean(fieldErrors.summary)}
                          className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2 text-[13px] leading-relaxed text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none ${
                            fieldErrors.summary
                              ? "border-red-400 focus:border-red-500"
                              : "border-zinc-200 focus:border-zinc-900"
                          }`}
                          disabled={isSubmitting}
                          id="progress-summary"
                          name="summary"
                          onChange={(event) =>
                            onDraftChange({ ...draft, summary: event.target.value })
                          }
                          placeholder="Jelaskan singkat apa yang kamu bangun"
                          rows={3}
                          value={draft.summary}
                        />
                        {fieldErrors.summary ? (
                          <p className="mt-1 text-xs text-red-600" id="progress-summary-error">
                            {fieldErrors.summary}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex justify-end">
                        <button
                          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-[0_10px_24px_-14px_rgba(24,24,27,0.8)] transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={isSubmitting}
                          type="submit"
                        >
                          <svg
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.75}
                            viewBox="0 0 24 24"
                          >
                            <path
                              d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <span>{isSubmitting ? "Mengirim..." : "Kirim karya"}</span>
                        </button>
                      </div>
                    </form>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
