"use client";

import type { FormEvent } from "react";
import type { CandidateMyApplication } from "../_lib/challenge-adapter";

export interface SubmissionDraft {
  repositoryUrl: string;
  summary: string;
}

export interface SubmissionFieldErrors {
  repositoryUrl?: string;
  summary?: string;
}

interface ApplicationActionCardProps {
  myApplication: CandidateMyApplication | null;
  draft: SubmissionDraft;
  onDraftChange: (nextDraft: SubmissionDraft) => void;
  onApply: () => void;
  isApplying: boolean;
  applyError: string | null;
  onSubmitWork: () => void;
  isSubmitting: boolean;
  submitBannerError: string | null;
  fieldErrors: SubmissionFieldErrors;
}

export function ApplicationActionCard({
  myApplication,
  draft,
  onDraftChange,
  onApply,
  isApplying,
  applyError,
  onSubmitWork,
  isSubmitting,
  submitBannerError,
  fieldErrors,
}: ApplicationActionCardProps) {
  // Keadaan a: Belum melamar
  if (!myApplication) {
    return (
      <section className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-5 sm:p-6">
        <h3 className="text-sm font-semibold text-zinc-900">Lamar tantangan</h3>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          Lamar terlebih dahulu untuk dapat mengirim karya. Setiap tantangan hanya dapat dilamar
          satu kali.
        </p>

        {applyError ? (
          <div
            className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-600"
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
            <span>{applyError}</span>
          </div>
        ) : null}

        <div className="mt-4">
          <button
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-[0_10px_24px_-14px_rgba(24,24,27,0.8)] transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isApplying}
            onClick={onApply}
            type="button"
          >
            {isApplying ? "Melamar..." : "Lamar tantangan"}
          </button>
        </div>
      </section>
    );
  }

  const isSubmittedState =
    myApplication.status === "SUBMITTED" ||
    myApplication.status === "ASSESSED" ||
    myApplication.submission !== null;

  // Keadaan c: Karya terkirim (status SUBMITTED maupun ASSESSED tampil identik tanpa rubrik/skor)
  if (isSubmittedState) {
    return (
      <section className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <svg
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-emerald-600"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="m8.5 12.25 2.25 2.25 4.75-4.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h3 className="text-sm font-semibold text-zinc-900">Karya terkirim</h3>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          Karyamu sudah diterima dan akan dinilai oleh recruiter.
        </p>

        {myApplication.submission ? (
          <div className="mt-4 space-y-3.5">
            <div>
              <p className="text-[11px] text-zinc-400">Tautan repositori</p>
              <a
                className="mt-0.5 inline-block break-all text-[13px] text-zinc-900 hover:underline"
                href={myApplication.submission.repositoryUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                {myApplication.submission.repositoryUrl}
              </a>
            </div>

            <div>
              <p className="text-[11px] text-zinc-400">Ringkasan singkat</p>
              <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-zinc-900">
                {myApplication.submission.summary}
              </p>
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  // Keadaan b: Sudah melamar -> form Kirim karya
  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmitWork();
  }

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-5 sm:p-6">
      <h3 className="text-sm font-semibold text-zinc-900">Kirim karya</h3>
      <p className="mt-1 text-xs leading-relaxed text-zinc-500">
        Kamu sudah melamar tantangan ini. Kirim tautan repositori dan ringkasan singkat karyamu.
      </p>

      {submitBannerError ? (
        <div
          className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-xs text-red-600"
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

      <form className="mt-4 space-y-4" noValidate onSubmit={handleFormSubmit}>
        <div>
          <label
            className="block text-xs font-medium text-zinc-800"
            htmlFor="submission-repository-url"
          >
            Tautan repositori
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-zinc-400">
              <svg
                aria-hidden="true"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <path
                  d="M14 5h5v5M10 14 19 5M19 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <input
              aria-describedby={
                fieldErrors.repositoryUrl ? "submission-repository-url-error" : undefined
              }
              aria-invalid={Boolean(fieldErrors.repositoryUrl)}
              className={`w-full rounded-xl border bg-white py-2.5 pr-3 pl-9 text-[13px] text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none ${
                fieldErrors.repositoryUrl
                  ? "border-red-400 focus:border-red-500"
                  : "border-zinc-200 focus:border-zinc-900"
              }`}
              disabled={isSubmitting}
              id="submission-repository-url"
              name="repositoryUrl"
              onChange={(event) =>
                onDraftChange({ ...draft, repositoryUrl: event.target.value })
              }
              placeholder="https://github.com/username/nama-repositori"
              type="url"
              value={draft.repositoryUrl}
            />
          </div>
          {fieldErrors.repositoryUrl ? (
            <p className="mt-1 text-xs text-red-600" id="submission-repository-url-error">
              {fieldErrors.repositoryUrl}
            </p>
          ) : null}
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-800" htmlFor="submission-summary">
            Ringkasan singkat
          </label>
          <textarea
            aria-describedby={fieldErrors.summary ? "submission-summary-error" : undefined}
            aria-invalid={Boolean(fieldErrors.summary)}
            className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none ${
              fieldErrors.summary
                ? "border-red-400 focus:border-red-500"
                : "border-zinc-200 focus:border-zinc-900"
            }`}
            disabled={isSubmitting}
            id="submission-summary"
            name="summary"
            onChange={(event) => onDraftChange({ ...draft, summary: event.target.value })}
            placeholder="Jelaskan pendekatan teknis, arsitektur singkat, dan pengujian yang disertakan."
            rows={3}
            value={draft.summary}
          />
          {fieldErrors.summary ? (
            <p className="mt-1 text-xs text-red-600" id="submission-summary-error">
              {fieldErrors.summary}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end">
          <button
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-medium text-white shadow-[0_10px_24px_-14px_rgba(24,24,27,0.8)] transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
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
    </section>
  );
}
