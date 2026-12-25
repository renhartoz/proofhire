"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText } from "lucide-react";
import { ApiClientError } from "@/lib/api-client";
import type { ErrorDetail } from "@/lib/errors";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
    <AppShell role="CANDIDATE">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Tantangan
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
              Pilih tantangan, lamar, lalu kirim karyamu pada tahap yang sedang aktif.
            </p>
          </div>
          {!isListLoading && !hasListError && challenges.length > 0 ? (
            <Badge variant="outline" className="w-fit">
              <span className="size-1.5 rounded-full bg-success-fg" />
              {challenges.length} tantangan tersedia
            </Badge>
          ) : null}
        </header>

        {hasListError ? (
          <ChallengeErrorState onRetry={() => void reloadListAndDetail(selectedId)} />
        ) : isListLoading && challenges.length === 0 ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
            <div className="hidden space-y-2 rounded-2xl border border-border bg-card p-2 lg:block">
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-20 rounded-xl" />
              <Skeleton className="h-16 rounded-xl" />
            </div>
            <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          </div>
        ) : challenges.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl border border-brand-border bg-brand-muted text-brand">
              <FileText aria-hidden="true" className="size-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">Belum ada tantangan tersedia</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Tantangan dari recruiter akan muncul di sini.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-4 lg:hidden">
              <Label htmlFor="candidate-challenge-select" className="mb-1.5">
                Pilih tantangan
              </Label>
              <select
                id="candidate-challenge-select"
                value={selectedId ?? ""}
                onChange={(event) => handleSelectChallenge(event.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-brand-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {challenges.map((challenge) => (
                  <option key={challenge.id} value={challenge.id}>
                    {challenge.title} — {challenge.position}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
              <aside className="hidden lg:sticky lg:top-20 lg:block">
                <Card className="rounded-2xl [--card-spacing:--spacing(2)]">
                  <CardContent>
                    <ChallengeList
                      items={challenges}
                      onSelect={handleSelectChallenge}
                      selectedId={selectedId}
                    />
                  </CardContent>
                </Card>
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
                  <Card className="rounded-2xl">
                    <CardContent className="space-y-4 px-4 sm:px-6">
                      <Skeleton className="h-8 w-2/3" />
                      <Skeleton className="h-12 w-1/2" />
                      <Skeleton className="h-20 w-full" />
                      <Skeleton className="h-28 w-full" />
                      <Skeleton className="h-40 w-full" />
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="rounded-2xl">
                    <CardContent className="space-y-6 px-4 sm:px-6">
                      <div>
                        <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                          {detail.title}
                        </h2>
                        <div className="mt-3">
                          <p className="text-xs text-muted-foreground">Posisi yang dituju</p>
                          <p className="mt-0.5 text-sm font-medium text-foreground">
                            {detail.position}
                          </p>
                        </div>
                      </div>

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

                      <div className="grid gap-5 border-t border-border pt-5">
                        <div>
                          <h3 className="text-sm font-semibold text-foreground">Deskripsi</h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                            {detail.description}
                          </p>
                        </div>

                        <div className="rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
                          <h3 className="text-sm font-semibold text-foreground">
                            Instruksi tugas
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                            {displayedInstructions}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </AppShell>
  );
}
