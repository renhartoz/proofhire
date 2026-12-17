import type { ReactNode } from "react";

/**
 * Shell terpusat untuk halaman autentikasi (/login, /register).
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-12 text-zinc-900">
      <div className="mb-8 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold text-white">
          P
        </span>
        <span className="text-lg font-semibold tracking-tight text-zinc-900">ProofHire</span>
      </div>
      <main className="w-full max-w-md">{children}</main>
    </div>
  );
}
