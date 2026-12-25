"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogoutButton } from "@/components/logout-button";
import { ApiClientError } from "@/lib/api-client";
import type { ErrorDetail } from "@/lib/errors";
import {
  applyToChallengeRequest,
  fetchCandidateChallengeDetail,
  fetchCandidateChallenges,
  fetchProgress,
  submitApplicationWorkRequest,
  type CandidateChallengeDetail,
  type CandidateChallengeListItem,
  type CandidateProgressData,
} from "../_lib/challenge-adapter";
import {
  ApplicationActionCard,
  type SubmissionDraft,
  type SubmissionFieldErrors,
} from "./application-action-card";
import { ChallengeErrorState } from "./challenge-error-state";
import { ChallengeList } from "./challenge-list";
import { ProgressCard } from "./progress-card";

const EMPTY_DRAFT: SubmissionDraft = {
  repositoryUrl: "",
  summary: "",
};

const SUBMIT_FAILED_BANNER = "Karya gagal dikirim. Periksa koneksi, lalu coba lagi.";

function extractFieldErrors(details?: ErrorDetail[]): {
  fieldErrors: SubmissionFieldErrors;
  hasFieldError: boolean;
} {
  const fieldErrors: SubmissionFieldErrors = {};
  if (!details) {
    return { fieldErrors, hasFieldError: false };
  }

  for (const item of details) {
    if (item.field === "repositoryUrl" && !fieldErrors.repositoryUrl) {
      fieldErrors.repositoryUrl = item.message;
    } else if (item.field === "summary" && !fieldErrors.summary) {
      fieldErrors.summary = item.message;
    }
  }

  return {
    fieldErrors,
    hasFieldError: Boolean(fieldErrors.repositoryUrl || fieldErrors.summary),
  };
}

export function CandidateChallengesView() {
  const [challenges, setChallenges] = useState<CandidateChallengeListItem[]>([]);
  const [isListLoading, setIsListLoading] = useState<boolean>(true);
  const [hasListError, setHasListError] = useState<boolean>(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CandidateChallengeDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState<boolean>(false);
  const [hasDetailError, setHasDetailError] = useState<boolean>(false);

  const [progress, setProgress] = useState<CandidateProgressData | null>(null);
  const [isProgressLoading, setIsProgressLoading] = useState<boolean>(false);
  const [hasProgressError, setHasProgressError] = useState<boolean>(false);

  // Simpan draft per tantangan agar isian tidak hilang saat gagal kirim atau berpindah item
  const [draftsByChallenge, setDraftsByChallenge] = useState<Record<string, SubmissionDraft>>({});
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitBannerError, setSubmitBannerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SubmissionFieldErrors>({});

  const activeDetailRequestRef = useRef<number>(0);
  const activeProgressRequestRef = useRef<number>(0);

  const loadProgress = useCallback(async (applicationId: string) => {
    const requestId = ++activeProgressRequestRef.current;
    setIsProgressLoading(true);
    setHasProgressError(false);

    try {
      const progressData = await fetchProgress(applicationId);
      if (requestId !== activeProgressRequestRef.current) {
        return;
      }
      setProgress(progressData);
    } catch {
      if (requestId !== activeProgressRequestRef.current) {
        return;
      }
      setHasProgressError(true);
    } finally {
      if (requestId === activeProgressRequestRef.current) {
        setIsProgressLoading(false);
      }
    }
  }, []);

  const loadDetail = useCallback(
    async (challengeId: string) => {
      const requestId = ++activeDetailRequestRef.current;
      activeProgressRequestRef.current += 1;
      setIsDetailLoading(true);
      setHasDetailError(false);
      setProgress(null);
      setHasProgressError(false);

      try {
        const data = await fetchCandidateChallengeDetail(challengeId);
        if (requestId !== activeDetailRequestRef.current) {
          return;
        }
        setDetail(data);

        if (data.myApplication) {
          void loadProgress(data.myApplication.id);
        } else {
          setIsProgressLoading(false);
        }
      } catch {
        if (requestId !== activeDetailRequestRef.current) {
          return;
        }
        setHasDetailError(true);
      } finally {
        if (requestId === activeDetailRequestRef.current) {
          setIsDetailLoading(false);
        }
      }
    },
    [loadProgress],
  );

  const fetchAndPopulateList = useCallback(
    async (preferredChallengeId?: string | null) => {
      try {
        const items = await fetchCandidateChallenges();
        setChallenges(items);

        if (items.length === 0) {
          setSelectedId(null);
          setDetail(null);
          setProgress(null);
          return;
        }

        const nextSelectedId =
          preferredChallengeId && items.some((item) => item.id === preferredChallengeId)
            ? preferredChallengeId
            : items[0].id;

        setSelectedId(nextSelectedId);
        await loadDetail(nextSelectedId);
      } catch {
        setHasListError(true);
      } finally {
        setIsListLoading(false);
      }
    },
    [loadDetail],
  );

  const reloadListAndDetail = useCallback(
    async (preferredChallengeId?: string | null) => {
      setIsListLoading(true);
      setHasListError(false);
      await fetchAndPopulateList(preferredChallengeId);
    },
    [fetchAndPopulateList],
  );

  useEffect(() => {
    let isCancelled = false;

    void (async () => {
      try {
        const items = await fetchCandidateChallenges();
        if (isCancelled) {
          return;
        }
        setChallenges(items);

        if (items.length === 0) {
          setSelectedId(null);
          setDetail(null);
          setProgress(null);
          return;
        }

        const initialId = items[0].id;
        setSelectedId(initialId);
        await loadDetail(initialId);
      } catch {
        if (!isCancelled) {
          setHasListError(true);
        }
      } finally {
        if (!isCancelled) {
          setIsListLoading(false);
        }
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [loadDetail]);

  function handleSelectChallenge(challengeId: string) {
    if (challengeId === selectedId && detail && !hasDetailError) {
      return;
    }
    setSelectedId(challengeId);
    setApplyError(null);
    setSubmitBannerError(null);
    setFieldErrors({});
    void loadDetail(challengeId);
  }

  function handleDraftChange(nextDraft: SubmissionDraft) {
    if (!selectedId) {
      return;
    }
    setDraftsByChallenge((prev) => ({
      ...prev,
      [selectedId]: nextDraft,
    }));
  }

  async function handleApply() {
    if (!selectedId || isApplying) {
      return;
    }

    setIsApplying(true);
    setApplyError(null);

    try {
      await applyToChallengeRequest(selectedId);
      await reloadListAndDetail(selectedId);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 409) {
        await reloadListAndDetail(selectedId);
        return;
      }
      const message =
        error instanceof ApiClientError
          ? error.message
          : "Lamaran gagal dikirim. Periksa koneksi, lalu coba lagi.";
      setApplyError(message);
    } finally {
      setIsApplying(false);
    }
  }

  async function handleSubmitWork() {
    if (!selectedId || !detail?.myApplication || isSubmitting) {
      return;
    }

    const applicationId = detail.myApplication.id;
    const currentDraft = draftsByChallenge[selectedId] ?? EMPTY_DRAFT;
    setIsSubmitting(true);
    setSubmitBannerError(null);
    setFieldErrors({});

    try {
      await submitApplicationWorkRequest(applicationId, {
        repositoryUrl: currentDraft.repositoryUrl,
        summary: currentDraft.summary,
        ...(progress?.activeStage.id ? { stageId: progress.activeStage.id } : {}),
      });

      setDraftsByChallenge((prev) => ({
        ...prev,
        [selectedId]: EMPTY_DRAFT,
      }));

      await loadProgress(applicationId);
      const updatedItems = await fetchCandidateChallenges();
      setChallenges(updatedItems);
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (
          error.status === 409 ||
          error.code === "CONFLICT" ||
          error.code === "STAGE_NOT_ACTIVE" ||
          error.code === "INVALID_STATUS_TRANSITION"
        ) {
          setSubmitBannerError(error.message || SUBMIT_FAILED_BANNER);
          setFieldErrors({});
          await loadProgress(applicationId);
          try {
            const updatedItems = await fetchCandidateChallenges();
            setChallenges(updatedItems);
          } catch {
            // Abaikan error refresh daftar jika progress sudah berhasil dimuat ulang
          }
          return;
        }

        if (error.status === 400 || error.code === "VALIDATION_ERROR") {
          const extracted = extractFieldErrors(error.details);
          if (extracted.hasFieldError) {
            setFieldErrors(extracted.fieldErrors);
            return;
          }
          setSubmitBannerError(error.message || SUBMIT_FAILED_BANNER);
          return;
        }
      }

      // Isian form tetap tersimpan di draftsByChallenge agar kandidat dapat mencoba lagi
      setSubmitBannerError(SUBMIT_FAILED_BANNER);
    } finally {
      setIsSubmitting(false);
    }
  }

  const currentDraft = selectedId ? (draftsByChallenge[selectedId] ?? EMPTY_DRAFT) : EMPTY_DRAFT;
  const displayedInstructions = detail?.myApplication
    ? (progress?.activeStage.instructions ?? detail.instructions)
    : (detail?.instructions ?? "");

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-8">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white shadow-sm transition-transform group-hover:scale-105">
              P
            </span>
            <span className="text-base font-semibold tracking-tight text-zinc-900">ProofHire</span>
            <span className="hidden rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium tracking-wider text-zinc-500 uppercase sm:inline-flex">
              Kandidat
            </span>
          </Link>
          <LogoutButton variant="compact" />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <header className="animate-rise mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-emerald-600 uppercase">
              Seleksi berbasis karya
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Tantangan
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-500">
              Pilih tantangan, lamar, lalu kirim karyamu.
            </p>
          </div>
          {!isListLoading && !hasListError && challenges.length > 0 ? (
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {challenges.length} tantangan tersedia
            </span>
          ) : null}
        </header>

        {hasListError ? (
          <ChallengeErrorState onRetry={() => void reloadListAndDetail(selectedId)} />
        ) : isListLoading && challenges.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
            <div className="space-y-2 rounded-3xl border border-zinc-200/80 bg-white p-2">
              <div className="h-20 animate-pulse rounded-2xl bg-zinc-100" />
              <div className="h-20 animate-pulse rounded-2xl bg-zinc-50" />
              <div className="h-16 animate-pulse rounded-2xl bg-zinc-50" />
            </div>
            <div className="space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-6">
              <div className="h-8 w-2/3 animate-pulse rounded-lg bg-zinc-100" />
              <div className="h-16 animate-pulse rounded-lg bg-zinc-50" />
              <div className="h-28 animate-pulse rounded-lg bg-zinc-50" />
              <div className="h-44 animate-pulse rounded-2xl border border-zinc-100 bg-zinc-50" />
            </div>
          </div>
        ) : challenges.length === 0 ? (
          <div className="animate-rise rounded-3xl border border-dashed border-zinc-300 bg-white/70 px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-500">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <path
                  d="M9 5h6M9 9h6M9 13h3M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="text-sm font-semibold text-zinc-900">Belum ada tantangan tersedia</p>
            <p className="mt-1 text-xs text-zinc-500">
              Tantangan dari recruiter akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
            <aside className="lg:sticky lg:top-24">
              <div className="rounded-3xl border border-zinc-200/80 bg-white/90 p-2 shadow-[0_20px_60px_-40px_rgba(24,24,27,0.35)] backdrop-blur-sm">
                <ChallengeList
                  items={challenges}
                  onSelect={handleSelectChallenge}
                  selectedId={selectedId}
                />
              </div>
            </aside>

            <section aria-live="polite" className="min-w-0">
              {hasDetailError ? (
                <ChallengeErrorState
                  onRetry={() => {
                    if (selectedId) {
                      void loadDetail(selectedId);
                    }
                  }}
                />
              ) : isDetailLoading || !detail ? (
                <div className="space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-6 sm:p-8">
                  <div className="h-8 w-2/3 animate-pulse rounded-lg bg-zinc-100" />
                  <div className="h-12 w-1/2 animate-pulse rounded-lg bg-zinc-50" />
                  <div className="h-20 animate-pulse rounded-lg bg-zinc-50" />
                  <div className="h-28 animate-pulse rounded-lg bg-zinc-50" />
                  <div className="h-40 animate-pulse rounded-2xl border border-zinc-100 bg-zinc-50" />
                </div>
              ) : (
                <div className="animate-rise space-y-6 rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] sm:p-8">
                  {/* 1. Judul + 2. Posisi yang dituju */}
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
                      {detail.title}
                    </h2>
                    <div className="mt-3">
                      <p className="text-[11px] text-zinc-400">Posisi yang dituju</p>
                      <p className="mt-0.5 text-[13px] font-medium text-zinc-900">
                        {detail.position}
                      </p>
                    </div>
                  </div>

                  {/* 3. Belum melamar: kartu Lamar tantangan | Sudah melamar: kartu Progress */}
                  <div>
                    {detail.myApplication ? (
                      <ProgressCard
                        draft={currentDraft}
                        fieldErrors={fieldErrors}
                        hasError={hasProgressError}
                        isLoading={isProgressLoading}
                        isSubmitting={isSubmitting}
                        onDraftChange={handleDraftChange}
                        onRetry={() => {
                          if (detail.myApplication) {
                            void loadProgress(detail.myApplication.id);
                          }
                        }}
                        onSubmitWork={() => void handleSubmitWork()}
                        progress={progress}
                        submitBannerError={submitBannerError}
                      />
                    ) : (
                      <ApplicationActionCard
                        applyError={applyError}
                        draft={currentDraft}
                        fieldErrors={fieldErrors}
                        isApplying={isApplying}
                        isSubmitting={isSubmitting}
                        myApplication={null}
                        onApply={() => void handleApply()}
                        onDraftChange={handleDraftChange}
                        onSubmitWork={() => void handleSubmitWork()}
                        submitBannerError={submitBannerError}
                      />
                    )}
                  </div>

                  {/* 4. Deskripsi + 5. Instruksi tugas */}
                  <div className="grid gap-4 border-t border-zinc-100 pt-5">
                    <div>
                      <h3 className="text-xs font-semibold text-zinc-800">Deskripsi</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                        {detail.description}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-zinc-100 bg-zinc-50/70 p-4 sm:p-5">
                      <h3 className="text-xs font-semibold text-zinc-800">Instruksi tugas</h3>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-600">
                        {displayedInstructions}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
