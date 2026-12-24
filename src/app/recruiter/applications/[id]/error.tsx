"use client";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ApplicationSummaryError({ error, reset }: ErrorProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-4 py-12 text-zinc-900">
      <div className="w-full max-w-lg rounded-3xl border border-zinc-200/80 bg-white p-10 text-center shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)]">
        <div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full border border-zinc-300 text-zinc-600">
          <svg
            className="h-4 w-4"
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
        </div>
        <h1 className="text-sm font-semibold text-zinc-900">
          Gagal memuat data
        </h1>
        <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500">
          {error.message || "Terjadi kesalahan saat mengambil data."}
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-4 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50"
        >
          Coba lagi
        </button>
      </div>
    </main>
  );
}