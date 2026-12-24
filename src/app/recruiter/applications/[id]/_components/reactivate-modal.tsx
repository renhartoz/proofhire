"use client";

import { useEffect, useRef, useState } from "react";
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

  useEffect(() => {
    if (!open) return;
    textareaRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSaving, onClose]);

  if (!open) return null;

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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs"
      onClick={handleClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reactivate-dialog-title"
        aria-describedby="reactivate-dialog-desc"
        className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_24px_70px_-30px_rgba(24,24,27,0.45)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="reactivate-dialog-title"
              className="text-base font-semibold text-zinc-900"
            >
              Aktifkan kembali lamaran
            </h2>
            <p
              id="reactivate-dialog-desc"
              className="mt-1 text-xs text-zinc-500"
            >
              Status lamaran akan kembali menjadi Berjalan.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            aria-label="Tutup dialog"
            className="rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                d="M18 6L6 18M6 6l12 12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-5">
          <label
            htmlFor="reactivate-reason"
            className="block text-xs font-medium text-zinc-700"
          >
            Alasan
          </label>
          <textarea
            ref={textareaRef}
            id="reactivate-reason"
            rows={3}
            value={reason}
            maxLength={1000}
            disabled={isSaving}
            onChange={(event) => handleReasonChange(event.target.value)}
            placeholder="Tulis alasan..."
            aria-invalid={Boolean(validationError)}
            aria-describedby={
              validationError ? "reactivate-reason-error" : undefined
            }
            className={`mt-1.5 w-full resize-none rounded-xl border px-3.5 py-2.5 text-sm text-zinc-900 transition placeholder:text-zinc-400 focus:ring-4 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-500 ${
              validationError
                ? "border-red-400 focus:border-red-500 focus:ring-red-500/10"
                : "border-zinc-200 focus:border-zinc-900 focus:ring-zinc-900/5"
            }`}
          />
          {validationError && (
            <p
              id="reactivate-reason-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-red-600"
            >
              {validationError}
            </p>
          )}

          {saveError && (
            <div
              role="alert"
              className="mt-3.5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <svg
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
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
              <span>{saveError}</span>
            </div>
          )}

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSaving}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-500"
            >
              {isSaving && (
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {isSaving ? "Menyimpan..." : "Aktifkan kembali"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}