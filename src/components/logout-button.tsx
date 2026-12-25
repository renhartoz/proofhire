"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LogoutButtonProps {
  variant?: "full" | "compact";
  className?: string;
}

/**
 * Tombol keluar bersama untuk area recruiter dan kandidat.
 * Memanggil POST /api/auth/logout lalu mengarahkan kembali ke halaman masuk.
 */
export function LogoutButton({ variant = "full", className }: LogoutButtonProps) {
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

  if (variant === "compact") {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => void handleLogout()}
        disabled={isPending}
        aria-label="Keluar dari akun"
        title="Keluar"
        className={className}
      >
        <LogOut aria-hidden="true" className="size-4" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void handleLogout()}
      disabled={isPending}
      aria-label="Keluar dari akun"
      className={cn("justify-start", className)}
    >
      <LogOut aria-hidden="true" className="size-4" />
      <span>{isPending ? "Keluar..." : "Keluar"}</span>
    </Button>
  );
}
