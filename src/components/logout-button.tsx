"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface LogoutButtonProps {
  variant?: "full" | "compact";
}

/**
 * Tombol keluar bersama untuk area recruiter dan kandidat.
 * Memanggil POST /api/auth/logout lalu mengarahkan kembali ke halaman masuk.
 */
export function LogoutButton({ variant = "full" }: LogoutButtonProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleLogout() {
    if (isPending) return;
    setIsPending(true);

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Best-effort: tetap arahkan ke halaman login.
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const baseClassName =
    "inline-flex items-center justify-center gap-2 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/20 disabled:cursor-not-allowed disabled:opacity-50";

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={() => void handleLogout()}
        disabled={isPending}
        aria-label="Keluar dari akun"
        title="Keluar"
        className={`${baseClassName} h-9 w-9 rounded-xl border border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50`}
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          viewBox="0 0 24 24"
        >
          <path
            d="M15 17l5-5-5-5M20 12H9M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleLogout()}
      disabled={isPending}
      aria-label="Keluar dari akun"
      className={`${baseClassName} w-full rounded-xl border border-zinc-200/80 bg-white px-3 py-2.5 hover:border-zinc-300 hover:bg-zinc-50`}
    >
      <svg
        aria-hidden="true"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        viewBox="0 0 24 24"
      >
        <path
          d="M15 17l5-5-5-5M20 12H9M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span>{isPending ? "Keluar..." : "Keluar"}</span>
    </button>
  );
}
