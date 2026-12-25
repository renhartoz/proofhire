"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, FilePlus2, LayoutGrid } from "lucide-react";
import {
  Suspense,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { BrandLogo } from "@/components/brand-logo";
import { cn } from "@/lib/utils";

type ShellRole = "RECRUITER" | "CANDIDATE";

interface AppShellProps {
  role: ShellRole;
  userName?: string;
  children: ReactNode;
}

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
};

const RECRUITER_NAV: NavItem[] = [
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
];

const CANDIDATE_NAV: NavItem[] = [
  {
    href: "/candidate/challenges",
    label: "Tantangan",
    icon: LayoutGrid,
  },
];

function getNavItems(role: ShellRole): NavItem[] {
  return role === "RECRUITER" ? RECRUITER_NAV : CANDIDATE_NAV;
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

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        active
          ? "bg-brand-muted text-brand"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      )}
    >
      <span>{item.label}</span>
    </Link>
  );
}

function DesktopNav({
  role,
  pathname,
}: {
  role: ShellRole;
  pathname: string | null;
}) {
  return (
    <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
      {getNavItems(role).map((item) => (
        <NavLink
          key={item.href}
          item={item}
          active={isNavActive(pathname, item.href)}
        />
      ))}
    </nav>
  );
}

function PathDesktopNav({ role }: { role: ShellRole }) {
  const pathname = usePathname();
  return <DesktopNav role={role} pathname={pathname} />;
}

function MobileNavLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className="flex flex-col items-center gap-1 rounded-xl py-2 min-h-14 text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {active ? (
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand-muted text-brand">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      ) : (
        <Icon aria-hidden="true" className="size-5 text-muted-foreground" />
      )}
      <span className={cn(active ? "text-brand" : "text-muted-foreground")}>
        {item.label}
      </span>
    </Link>
  );
}

function MobileNav({
  role,
  pathname,
}: {
  role: ShellRole;
  pathname: string | null;
}) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <div
        className={cn("grid", role === "RECRUITER" ? "grid-cols-2" : "grid-cols-1")}
      >
        {getNavItems(role).map((item) => (
          <MobileNavLink
            key={item.href}
            item={item}
            active={isNavActive(pathname, item.href)}
          />
        ))}
      </div>
    </nav>
  );
}

function PathMobileNav({ role }: { role: ShellRole }) {
  const pathname = usePathname();
  return <MobileNav role={role} pathname={pathname} />;
}

function useCurrentUserName(providedName?: string): string | undefined {
  const [fetchedName, setFetchedName] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (providedName !== undefined) return;

    let cancelled = false;

    async function loadUserName() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "same-origin",
        });
        if (!response.ok) return;

        const payload: unknown = await response.json();
        const name = (
          payload as { data?: { user?: { name?: unknown } } } | null
        )?.data?.user?.name;

        if (!cancelled && typeof name === "string" && name.trim().length > 0) {
          setFetchedName(name);
        }
      } catch {
        // Diamkan: fallback nama tetap dipakai bila profil tidak tersedia.
      }
    }

    void loadUserName();

    return () => {
      cancelled = true;
    };
  }, [providedName]);

  return providedName ?? fetchedName;
}

export function AppShell({ role, userName, children }: AppShellProps) {
  const effectiveUserName = useCurrentUserName(userName);

  return (
    <div className="min-h-dvh bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            aria-label="ProofHire — Beranda"
            className="inline-flex h-10 min-w-10 shrink-0 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <BrandLogo className="size-8 sm:size-9" />
            <span className="hidden text-lg font-bold tracking-tight sm:inline">
              ProofHire
            </span>
          </Link>
          <Suspense fallback={<DesktopNav role={role} pathname={null} />}>
            <PathDesktopNav role={role} />
          </Suspense>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <UserMenu userName={effectiveUserName} role={role} />
          </div>
        </div>
      </header>
      {children}
      <Suspense fallback={<MobileNav role={role} pathname={null} />}>
        <PathMobileNav role={role} />
      </Suspense>
    </div>
  );
}
