import type { ReactNode } from "react";

const HIGHLIGHTS = [
  "Tantangan dengan rubrik berbobot yang seragam",
  "Kirim karya lewat tautan repositori dan ringkasan",
  "Skor akhir dihitung konsisten oleh backend",
];

/**
 * Shell terpusat untuk halaman autentikasi (/login, /register).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900 lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <aside className="relative hidden overflow-hidden bg-zinc-950 p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
        <div className="grid-noise pointer-events-none absolute inset-0 opacity-70" />
        <div className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sm font-bold text-zinc-950">
            P
          </span>
          <span className="text-lg font-semibold tracking-tight">ProofHire</span>
        </div>

        <div className="animate-rise relative max-w-lg">
          <p className="text-xs font-semibold tracking-[0.22em] text-emerald-300/90 uppercase">
            Seleksi berbasis karya
          </p>
          <h2 className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight xl:text-5xl">
            Bukan sekadar CV.
            <br />
            <span className="text-zinc-400">Bukti karya yang berbicara.</span>
          </h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-zinc-400">
            Recruiter menyusun tantangan dan rubrik berbobot. Kandidat mengirim karya. Penilaian
            berjalan konsisten dalam satu alur.
          </p>
          <ul className="mt-10 space-y-3 text-sm text-zinc-300">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-3">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] tracking-wide text-zinc-500">ProofHire · Milestone 1</p>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-10 sm:px-8">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(16,185,129,0.08),transparent_45%)]" />
        <div className="relative w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white">
              P
            </span>
            <span className="text-base font-semibold tracking-tight">ProofHire</span>
          </div>
          <div className="animate-rise rounded-3xl border border-zinc-200/70 bg-white/90 p-6 shadow-[0_28px_80px_-36px_rgba(24,24,27,0.28)] backdrop-blur-sm sm:p-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
