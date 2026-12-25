"use client";

import {
  CircleAlert,
  CircleCheck,
  CircleX,
  Link2,
  Lock,
  Send,
} from "lucide-react";
import type { FormEvent } from "react";
import type {
  CandidateApplicationStatus,
  CandidateProgressData,
  ProgressStageItem,
} from "../_lib/challenge-adapter";
import type { SubmissionDraft, SubmissionFieldErrors } from "./application-action-card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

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
    return <Badge variant="destructive">Gugur</Badge>;
  }

  if (status === "DITERIMA") {
    return <Badge variant="success">Diterima</Badge>;
  }

  return <Badge variant="outline">Berjalan</Badge>;
}

function StageRightBadge({ stage }: { stage: ProgressStageItem }) {
  if (stage.result === "LOLOS") {
    return <Badge variant="success">Lolos</Badge>;
  }

  if (stage.result === "TIDAK_LOLOS") {
    return <Badge variant="destructive">Tidak lolos</Badge>;
  }

  if (stage.notContinued) {
    return <Badge variant="outline">Tidak dilanjutkan</Badge>;
  }

  if (stage.label === "TERKUNCI" || stage.progress === null) {
    return <Badge variant="outline">Terkunci</Badge>;
  }

  if (stage.progress === "MENUNGGU_PENILAIAN") {
    return <Badge variant="warning">Menunggu penilaian</Badge>;
  }

  return <Badge variant="secondary">Belum kirim karya</Badge>;
}

function StageTimelineIcon({ stage }: { stage: ProgressStageItem }) {
  if (stage.result === "LOLOS") {
    return (
      <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <CircleCheck aria-hidden="true" className="size-3.5" />
      </span>
    );
  }

  if (stage.result === "TIDAK_LOLOS") {
    return (
      <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-destructive-border bg-destructive-bg text-destructive-fg">
        <CircleX aria-hidden="true" className="size-3.5" />
      </span>
    );
  }

  if (stage.label === "AKTIF") {
    return (
      <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-card text-[11px] font-semibold text-foreground">
        {stage.order}
      </span>
    );
  }

  return (
    <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground">
      <Lock aria-hidden="true" className="size-3" />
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
        aria-busy="true"
        className="rounded-lg border border-border bg-muted/30 p-5 sm:p-6"
      >
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((row) => (
            <div className="flex items-center gap-3" key={row}>
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <Skeleton className="h-3.5 w-32" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (hasError && !progress) {
    return (
      <section className="flex flex-col items-center justify-center rounded-lg border border-border bg-muted/30 px-6 py-12 text-center">
        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <CircleAlert aria-hidden="true" className="size-5" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">Gagal memuat progress</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Terjadi kesalahan saat mengambil data.
        </p>
        <Button variant="outline" className="mt-4" onClick={onRetry} type="button">
          Coba lagi
        </Button>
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
    <section className="rounded-lg border border-border bg-muted/30 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Progress</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Tahap {progress.position.current} dari {progress.position.total}
          </p>
        </div>
        <ApplicationStatusPill status={progress.application.status} />
      </div>

      <ol className="mt-5">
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
            <li className="relative flex gap-3.5" key={stage.id}>
              <div className="flex flex-col items-center">
                <StageTimelineIcon stage={stage} />
                {!isLast ? <div className="my-1 w-px flex-1 bg-border" /> : null}
              </div>

              <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-5"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className={`text-xs ${
                        isLockedOrAbandoned ? "text-muted-foreground" : "text-muted-foreground"
                      }`}
                    >
                      Tahap {stage.order}
                    </p>
                    <p
                      className={`text-sm font-medium ${
                        isLockedOrAbandoned ? "text-muted-foreground" : "text-foreground"
                      }`}
                    >
                      {stage.name}
                    </p>
                  </div>
                  <StageRightBadge stage={stage} />
                </div>

                {showSubmittedTimestamp && stage.submittedAt ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Karya terkirim {formatSubmittedDate(stage.submittedAt)}
                  </p>
                ) : null}

                {showFeedbackBox && stage.feedback ? (
                  <div className="mt-3 rounded-md border border-border bg-card p-3.5">
                    <p className="text-xs font-medium text-muted-foreground">Feedback</p>
                    <div className="mt-2.5 space-y-2">
                      {stage.feedback.map((item) => (
                        <div
                          className="flex items-center justify-between gap-4 text-xs"
                          key={item.dimension}
                        >
                          <span className="text-foreground/80">{item.dimension}</span>
                          <span className="shrink-0 font-medium text-foreground">
                            {item.level}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {showInlineForm ? (
                  <div className="mt-3">
                    {submitBannerError ? (
                      <Alert variant="destructive" className="mb-3">
                        <CircleAlert aria-hidden="true" />
                        <AlertDescription className="text-destructive-fg">
                          {submitBannerError}
                        </AlertDescription>
                      </Alert>
                    ) : null}

                    <form className="space-y-3.5" noValidate onSubmit={handleFormSubmit}>
                      <div className="space-y-1.5">
                        <Label htmlFor="progress-repository-url">Tautan repositori</Label>
                        <div className="relative">
                          <Link2
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                          />
                          <Input
                            aria-describedby={
                              fieldErrors.repositoryUrl
                                ? "progress-repository-url-error"
                                : undefined
                            }
                            aria-invalid={Boolean(fieldErrors.repositoryUrl)}
                            className="pl-9"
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
                        </div>
                        {fieldErrors.repositoryUrl ? (
                          <p
                            className="text-xs text-destructive-fg"
                            id="progress-repository-url-error"
                          >
                            {fieldErrors.repositoryUrl}
                          </p>
                        ) : null}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="progress-summary">Ringkasan singkat</Label>
                        <Textarea
                          aria-describedby={
                            fieldErrors.summary ? "progress-summary-error" : undefined
                          }
                          aria-invalid={Boolean(fieldErrors.summary)}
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
                          <p
                            className="text-xs text-destructive-fg"
                            id="progress-summary-error"
                          >
                            {fieldErrors.summary}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex justify-end">
                        <Button type="submit" disabled={isSubmitting}>
                          <Send aria-hidden="true" className="size-4" />
                          <span>{isSubmitting ? "Mengirim..." : "Kirim karya"}</span>
                        </Button>
                      </div>
                    </form>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
