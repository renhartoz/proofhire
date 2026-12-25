"use client";

import { CircleAlert, CircleCheck, Link2, Send } from "lucide-react";
import type { FormEvent } from "react";
import type { CandidateMyApplication } from "../_lib/challenge-adapter";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
      <section className="rounded-xl border border-border bg-muted/30 p-5 sm:p-6">
        <h3 className="text-base font-semibold text-foreground">Lamar tantangan</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Lamar terlebih dahulu untuk dapat mengirim karya. Setiap tantangan hanya dapat
          dilamar satu kali.
        </p>

        {applyError ? (
          <Alert variant="destructive" className="mt-4">
            <CircleAlert aria-hidden="true" />
            <AlertDescription className="text-destructive-fg">{applyError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="mt-4">
          <Button type="button" onClick={onApply} disabled={isApplying} className="h-11 rounded-xl px-5">
            {isApplying ? "Melamar..." : "Lamar tantangan"}
          </Button>
        </div>
      </section>
    );
  }

  const isSubmittedState =
    myApplication.submission !== null ||
    myApplication.status === "GUGUR" ||
    myApplication.status === "DITERIMA";

  // Keadaan c: Karya terkirim (tanpa membocorkan rubrik/skor)
  if (isSubmittedState) {
    return (
      <section className="rounded-xl border border-border bg-muted/30 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-success-fg" />
          <h3 className="text-base font-semibold text-foreground">Karya terkirim</h3>
          <Badge variant="success" className="ml-auto">
            Terkirim
          </Badge>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Karyamu sudah diterima dan akan dinilai oleh recruiter.
        </p>

        {myApplication.submission ? (
          <div className="mt-4 space-y-3.5">
            <div>
              <p className="text-xs text-muted-foreground">Tautan repositori</p>
              <a
                className="mt-0.5 inline-block rounded-sm break-all text-sm text-brand underline underline-offset-4 outline-none hover:text-brand/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                href={myApplication.submission.repositoryUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                {myApplication.submission.repositoryUrl}
              </a>
            </div>

            <div>
              <p className="text-xs text-muted-foreground">Ringkasan singkat</p>
              <p className="mt-0.5 text-sm leading-relaxed whitespace-pre-line text-foreground">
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
    <section className="rounded-xl border border-border bg-muted/30 p-5 sm:p-6">
      <h3 className="text-base font-semibold text-foreground">Kirim karya</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Kamu sudah melamar tantangan ini. Kirim tautan repositori dan ringkasan singkat
        karyamu.
      </p>

      {submitBannerError ? (
        <Alert variant="destructive" className="mt-4">
          <CircleAlert aria-hidden="true" />
          <AlertDescription className="text-destructive-fg">
            {submitBannerError}
          </AlertDescription>
        </Alert>
      ) : null}

      <form className="mt-4 space-y-4" noValidate onSubmit={handleFormSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="submission-repository-url">Tautan repositori</Label>
          <div className="relative">
            <Link2
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-describedby={
                fieldErrors.repositoryUrl
                  ? "submission-repository-url-error"
                  : undefined
              }
              aria-invalid={Boolean(fieldErrors.repositoryUrl)}
              className="h-11 rounded-xl pl-10"
              disabled={isSubmitting}
              id="submission-repository-url"
              name="repositoryUrl"
              onChange={(event) =>
                onDraftChange({ ...draft, repositoryUrl: event.target.value })
              }
              placeholder="https://github.com/username/repo"
              type="url"
              value={draft.repositoryUrl}
            />
          </div>
          {fieldErrors.repositoryUrl ? (
            <p
              className="text-xs text-destructive-fg"
              id="submission-repository-url-error"
            >
              {fieldErrors.repositoryUrl}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="submission-summary">Ringkasan singkat</Label>
          <Textarea
            className="rounded-xl"
            aria-describedby={fieldErrors.summary ? "submission-summary-error" : undefined}
            aria-invalid={Boolean(fieldErrors.summary)}
            disabled={isSubmitting}
            id="submission-summary"
            name="summary"
            onChange={(event) => onDraftChange({ ...draft, summary: event.target.value })}
            placeholder="Jelaskan pendekatan teknis, arsitektur singkat, dan pengujian yang disertakan."
            rows={4}
            value={draft.summary}
          />
          {fieldErrors.summary ? (
            <p className="text-xs text-destructive-fg" id="submission-summary-error">
              {fieldErrors.summary}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} className="h-11 rounded-xl px-5">
            <Send aria-hidden="true" className="size-4" />
            <span>{isSubmitting ? "Mengirim..." : "Kirim karya"}</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
