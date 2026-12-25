"use client";

import { CircleAlert, LoaderCircle, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import type { ReactivateApiResponse } from "../_types";

interface ReactivateModalProps {
  open: boolean;
  applicationId: string;
  onClose: () => void;
  onSuccess: (result: ReactivateApiResponse) => void;
}

export function ReactivateModal({
  open,
  applicationId,
  onClose,
  onSuccess,
}: ReactivateModalProps) {
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const timer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      previouslyFocusedRef.current?.focus();
    };
  }, [open]);

  const handleClose = () => {
    if (isSaving) return;
    setReason("");
    setValidationError(null);
    setSaveError(null);
    onClose();
  };

  const handleReasonChange = (nextValue: string) => {
    setReason(nextValue);
    if (validationError) setValidationError(null);
    if (saveError) setSaveError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError("Alasan wajib diisi.");
      setSaveError(null);
      textareaRef.current?.focus();
      return;
    }

    if (trimmed.length < 5) {
      setValidationError("Alasan reaktivasi minimal 5 karakter.");
      setSaveError(null);
      textareaRef.current?.focus();
      return;
    }

    setIsSaving(true);
    setValidationError(null);
    setSaveError(null);

    try {
      const result = await apiFetch<ReactivateApiResponse>(
        `/api/applications/${applicationId}/reactivate`,
        {
          method: "POST",
          body: JSON.stringify({ reason: trimmed }),
        },
      );

      setReason("");
      onSuccess(result);
    } catch (error: unknown) {
      const message =
        error instanceof ApiClientError && error.message
          ? error.message
          : "Gagal disimpan. Coba lagi.";
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-w-md gap-5 rounded-2xl p-6"
        onEscapeKeyDown={(event) => {
          if (isSaving) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (isSaving) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          textareaRef.current?.focus();
        }}
      >
        <DialogHeader className="gap-1.5">
          <div className="flex items-start justify-between gap-4">
            <DialogTitle className="text-lg font-bold tracking-tight">
              Aktifkan kembali lamaran
            </DialogTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleClose}
              disabled={isSaving}
              aria-label="Tutup dialog"
              className="-mt-1.5 -mr-1.5 shrink-0"
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <DialogDescription id="reactivate-dialog-desc" className="text-sm leading-relaxed">
            Status lamaran akan kembali menjadi Berjalan. Alasan wajib diisi minimal 5
            karakter dan akan tercatat di audit log.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reactivate-reason">Alasan</Label>
            <Textarea
              ref={textareaRef}
              className="rounded-xl"
              id="reactivate-reason"
              rows={4}
              value={reason}
              maxLength={1000}
              disabled={isSaving}
              onChange={(event) => handleReasonChange(event.target.value)}
              placeholder="Tulis alasan mengapa lamaran ini diaktifkan kembali..."
              aria-invalid={Boolean(validationError)}
              aria-describedby={
                validationError
                  ? "reactivate-dialog-desc reactivate-reason-error"
                  : "reactivate-dialog-desc"
              }
            />
            {validationError && (
              <p
                id="reactivate-reason-error"
                role="alert"
                className="text-xs font-medium text-destructive-fg"
              >
                {validationError}
              </p>
            )}
          </div>

          {saveError && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden="true" />
              <AlertDescription className="text-destructive-fg">
                {saveError}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSaving}
              className="h-10 rounded-xl px-4"
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSaving} className="h-10 rounded-xl px-4">
              {isSaving ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : null}
              {isSaving ? "Menyimpan..." : "Aktifkan kembali"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
