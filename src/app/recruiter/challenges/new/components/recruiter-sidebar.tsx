"use client";

import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";

interface RecruiterSidebarProps {
  activePath: "/recruiter/challenges/new" | "/recruiter/assessments";
  userName?: string;
}

const NAV_ITEMS = [
  { href: "/recruiter/challenges/new" as const, label: "Buat tantangan" },
  { href: "/recruiter/assessments" as const, label: "Penilaian karya" },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RC";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function RecruiterSidebar({ activePath, userName }: RecruiterSidebarProps) {
  const displayName = userName?.trim() || "Recruiter";

  return (
    <aside className="sticky top-0 z-30 flex w-full shrink-0 flex-col border-b border-zinc-200/80 bg-white/85 backdrop-blur-xl md:min-h-screen md:w-64 md:border-r md:border-b-0">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 md:px-6 md:pt-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white shadow-sm transition-transform group-hover:scale-105">
            P
          </span>
          <span className="text-base font-semibold tracking-tight text-zinc-900">ProofHire</span>
          <span className="hidden rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium tracking-wider text-zinc-500 uppercase sm:inline-flex">
            Recruiter
          </span>
        </Link>
        <div className="md:hidden">
          <LogoutButton variant="compact" />
        </div>
      </div>

      <nav className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto px-4 pb-3 md:mt-8 md:flex-col md:gap-1 md:overflow-visible md:px-4 md:pb-0">
        {NAV_ITEMS.map((item) => {
          const isActive = activePath === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors ${
                isActive
                  ? "bg-zinc-900 font-medium text-white shadow-sm"
                  : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-300" : "bg-zinc-300"}`}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto hidden border-t border-zinc-200/80 p-4 md:block">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-[11px] font-semibold text-zinc-700">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-zinc-900">{displayName}</p>
            <p className="text-[11px] text-zinc-500">Recruiter</p>
          </div>
        </div>
        <LogoutButton variant="full" />
      </div>
    </aside>
  );
}
