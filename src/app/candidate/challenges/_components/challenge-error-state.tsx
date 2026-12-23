"use client";

interface ChallengeErrorStateProps {
  onRetry: () => void;
}

export function ChallengeErrorState({ onRetry }: ChallengeErrorStateProps) {
  return (
    <div className="animate-rise flex flex-col items-center justify-center rounded-3xl border border-zinc-200/80 bg-white px-6 py-14 text-center shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)]">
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
      <h2 className="text-sm font-semibold text-zinc-900">Tantangan gagal dimuat</h2>
      <p className="mt-1 text-xs text-zinc-500">Terjadi kesalahan saat mengambil data.</p>
      <button
        className="mt-4 cursor-pointer rounded-full border border-zinc-200 bg-white px-4 py-1.5 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
        onClick={onRetry}
        type="button"
      >
        Coba lagi
      </button>
    </div>
  );
}
