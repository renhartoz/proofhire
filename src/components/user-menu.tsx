"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type ShellRole = "RECRUITER" | "CANDIDATE";

interface UserMenuProps {
  userName?: string;
  role?: ShellRole;
}

function getInitials(name?: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

/**
 * Menu pengguna di pojok kanan topbar: avatar bulat dengan inisial,
 * nama + peran, lalu item Keluar (POST /api/auth/logout).
 */
export function UserMenu({ userName, role }: UserMenuProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  const displayName =
    userName?.trim() || (role === "RECRUITER" ? "Recruiter" : "Kandidat");
  const roleLabel = role === "RECRUITER" ? "Recruiter" : "Kandidat";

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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Menu pengguna"
          className="flex size-10 items-center justify-center rounded-full border border-brand-border bg-brand-muted text-sm font-bold text-brand outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span>{getInitials(userName)}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="text-sm font-medium text-foreground">
            {displayName}
          </span>
          <span className="text-xs text-muted-foreground">{roleLabel}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={isPending}
          onClick={() => void handleLogout()}
        >
          <LogOut aria-hidden="true" className="size-4" />
          <span>{isPending ? "Keluar..." : "Keluar"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
