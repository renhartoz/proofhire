"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, FilePlus2 } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type ShellRole = "RECRUITER" | "CANDIDATE";

interface AppShellProps {
  role: ShellRole;
  userName?: string;
  children: ReactNode;
}

const RECRUITER_NAV = [
  {
    href: "/recruiter/challenges/new",
    label: "Buat tantangan",
    icon: FilePlus2,
  },
  {
    href: "/recruiter/assessments",
    label: "Penilaian karya",
    icon: ClipboardCheck,
  },
] as const;

function getInitials(name?: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PH";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function isNavActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/recruiter/assessments") {
    return (
      pathname.startsWith("/recruiter/assessments") ||
      pathname.startsWith("/recruiter/applications")
    );
  }
  return pathname.startsWith(href);
}

function Brand({ role }: { role?: string }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
      <span className="relative flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
        P
        <span
          aria-hidden="true"
          className="absolute right-1 bottom-1 size-1.5 rounded-full bg-brand"
        />
      </span>
      <span className="text-sm font-semibold tracking-tight text-foreground">ProofHire</span>
      {role ? (
        <Badge variant="outline" className="hidden sm:inline-flex">
          {role}
        </Badge>
      ) : null}
    </Link>
  );
}

function RecruiterNavLinks({
  pathname,
  compact = false,
}: {
  pathname: string | null;
  compact?: boolean;
}) {
  return (
    <nav
      aria-label="Navigasi recruiter"
      className={
        compact
          ? "no-scrollbar flex items-center gap-1 overflow-x-auto"
          : "flex flex-col gap-1"
      }
    >
      {RECRUITER_NAV.map((item) => {
        const Icon = item.icon;
        const active = isNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2.5 rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              active
                ? "bg-secondary text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function RecruiterSidebarNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  return <RecruiterNavLinks pathname={pathname} compact={compact} />;
}

export function AppShell({ role, userName, children }: AppShellProps) {
  const displayName = userName?.trim() || (role === "RECRUITER" ? "Recruiter" : "Kandidat");
  const roleLabel = role === "RECRUITER" ? "Recruiter" : "Kandidat";

  if (role === "CANDIDATE") {
    return (
      <div className="min-h-dvh bg-background text-foreground">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
            <Brand role={roleLabel} />
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                <span className="flex size-8 items-center justify-center rounded-full border border-border bg-muted text-[11px] font-semibold text-foreground">
                  {getInitials(userName)}
                </span>
                <span className="max-w-36 truncate">{displayName}</span>
              </span>
              <ThemeToggle />
              <LogoutButton variant="compact" />
            </div>
          </div>
        </header>
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background text-foreground md:flex">
      <aside className="sticky top-0 z-40 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <Brand role={roleLabel} />
        </div>

        <div className="p-3">
          <Suspense fallback={<RecruiterNavLinks pathname={null} />}>
            <RecruiterSidebarNav />
          </Suspense>
        </div>

        <div className="mt-auto space-y-3 border-t border-sidebar-border p-3">
          <div className="flex items-center gap-2.5 px-1">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-[11px] font-semibold text-foreground">
              {getInitials(userName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-foreground">{displayName}</p>
              <p className="text-[11px] text-muted-foreground">Recruiter</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LogoutButton variant="full" className="flex-1" />
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur md:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <Brand />
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <LogoutButton variant="compact" />
            </div>
          </div>
          <div className="border-t border-border px-3 py-2">
            <Suspense fallback={<RecruiterNavLinks pathname={null} compact />}>
              <RecruiterSidebarNav compact />
            </Suspense>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
