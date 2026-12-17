"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError } from "@/lib/api-client";
import type { ErrorDetail } from "@/lib/errors";
import {
  applyToChallengeRequest,
  fetchCandidateChallengeDetail,
  fetchCandidateChallenges,
  submitApplicationWorkRequest,
  type CandidateChallengeDetail,
  type CandidateChallengeListItem,
} from "../_lib/challenge-adapter";
import {
  ApplicationActionCard,
  type SubmissionDraft,
  type SubmissionFieldErrors,
} from "./application-action-card";
import { ChallengeErrorState } from "./challenge-error-state";
import { ChallengeList } from "./challenge-list";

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

  // Simpan draft per tantangan agar isian tidak hilang saat gagal kirim atau berpindah item
  const [draftsByChallenge, setDraftsByChallenge] = useState<Record<string, SubmissionDraft>>({});
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitBannerError, setSubmitBannerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SubmissionFieldErrors>({});

  const activeDetailRequestRef = useRef<number>(0);

  const loadDetail = useCallback(async (challengeId: string) => {
    const requestId = ++activeDetailRequestRef.current;
    setIsDetailLoading(true);
    setHasDetailError(false);

    try {
      const data = await fetchCandidateChallengeDetail(challengeId);
      if (requestId !== activeDetailRequestRef.current) {
        return;
      }
      setDetail(data);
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
  }, []);

  const fetchAndPopulateList = useCallback(
    async (preferredChallengeId?: string | null) => {
      try {
        const items = await fetchCandidateChallenges();
        setChallenges(items);

        if (items.length === 0) {
          setSelectedId(null);
          setDetail(null);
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

    const currentDraft = draftsByChallenge[selectedId] ?? EMPTY_DRAFT;
    setIsSubmitting(true);
    setSubmitBannerError(null);
    setFieldErrors({});

    try {
      await submitApplicationWorkRequest(detail.myApplication.id, {
        repositoryUrl: currentDraft.repositoryUrl,
        summary: currentDraft.summary,
      });

      await reloadListAndDetail(selectedId);
    } catch (error) {
      if (error instanceof ApiClientError) {
        // 409 saat kirim: muat ulang data terbaru dan tampilkan kartu "Karya terkirim"
        if (error.status === 409 || error.code === "CONFLICT") {
          setSubmitBannerError(null);
          setFieldErrors({});
          await reloadListAndDetail(selectedId);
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
  const stageOneInstructions = detail?.instructions ?? "";

  return (
    <main className="min-h-screen bg-white text-zinc-900">
      <div className="mx-auto max-w-5xl px-6 py-10 sm:px-10">
        <header className="mb-8">
          <h1 className="text-2xl font-medium tracking-tight text-zinc-900">Tantangan</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Pilih tantangan, lamar, lalu kirim karyamu.
          </p>
        </header>

        {hasListError ? (
          <ChallengeErrorState onRetry={() => void reloadListAndDetail(selectedId)} />
        ) : isListLoading && challenges.length === 0 ? (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[250px_1fr]">
            <div className="space-y-2">
              <div className="h-20 animate-pulse rounded-xl bg-stone-100" />
              <div className="h-20 animate-pulse rounded-xl bg-stone-50" />
              <div className="h-16 animate-pulse rounded-xl bg-stone-50" />
            </div>
            <div className="space-y-4">
              <div className="h-7 w-2/3 animate-pulse rounded bg-stone-100" />
              <div className="h-16 animate-pulse rounded bg-stone-50" />
              <div className="h-28 animate-pulse rounded bg-stone-50" />
              <div className="h-44 animate-pulse rounded-2xl border border-zinc-100 bg-stone-50" />
            </div>
          </div>
        ) : challenges.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-14 text-center">
            <p className="text-sm font-medium text-zinc-700">Belum ada tantangan tersedia</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-[250px_1fr]">
            <aside>
              <ChallengeList
                items={challenges}
                onSelect={handleSelectChallenge}
                selectedId={selectedId}
              />
            </aside>

            <section aria-live="polite">
              {hasDetailError ? (
                <ChallengeErrorState
                  onRetry={() => {
                    if (selectedId) {
                      void loadDetail(selectedId);
                    }
                  }}
                />
              ) : isDetailLoading || !detail ? (
                <div className="space-y-4">
                  <div className="h-7 w-2/3 animate-pulse rounded bg-stone-100" />
                  <div className="h-12 w-1/2 animate-pulse rounded bg-stone-50" />
                  <div className="h-20 animate-pulse rounded bg-stone-50" />
                  <div className="h-28 animate-pulse rounded bg-stone-50" />
                  <div className="h-40 animate-pulse rounded-2xl border border-zinc-100 bg-stone-50" />
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-zinc-900">
                      {detail.title}
                    </h2>

                    <div className="mt-3">
                      <p className="text-[11px] text-zinc-400">Posisi yang dituju</p>
                      <p className="mt-0.5 text-[13px] font-medium text-zinc-900">
                        {detail.position}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-zinc-800">Deskripsi</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">
                      {detail.description}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-zinc-800">Instruksi tugas</h3>
                    <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-zinc-600">
                      {stageOneInstructions}
                    </p>
                  </div>

                  <div className="pt-1">
                    <ApplicationActionCard
                      applyError={applyError}
                      draft={currentDraft}
                      fieldErrors={fieldErrors}
                      isApplying={isApplying}
                      isSubmitting={isSubmitting}
                      myApplication={detail.myApplication}
                      onApply={() => void handleApply()}
                      onDraftChange={handleDraftChange}
                      onSubmitWork={() => void handleSubmitWork()}
                      submitBannerError={submitBannerError}
                    />
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
