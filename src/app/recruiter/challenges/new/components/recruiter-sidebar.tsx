"use client";

import Link from "next/link";

interface RecruiterSidebarProps {
  activePath: "/recruiter/challenges/new" | "/recruiter/assessments";
}

const NAV_ITEMS = [
  { href: "/recruiter/challenges/new" as const, label: "Buat tantangan" },
  { href: "/recruiter/assessments" as const, label: "Penilaian karya" },
];

export function RecruiterSidebar({ activePath }: RecruiterSidebarProps) {
  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-zinc-200 bg-white px-4 py-4 md:min-h-screen md:w-56 md:border-r md:border-b-0 md:px-4 md:py-6">
      <div>
        <Link href="/" className="flex items-center gap-2 px-2 text-sm font-semibold text-zinc-900">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-900 text-[11px] font-bold text-white">
            P
          </span>
          <span>ProofHire</span>
        </Link>

        <nav className="mt-5 flex gap-1 md:flex-col">
          {NAV_ITEMS.map((item) => {
            const isActive = activePath === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-sm transition ${
                  isActive
                    ? "bg-zinc-100 font-medium text-zinc-900"
                    : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 hidden border-t border-zinc-100 pt-4 md:block ">
        <p className="px-2 text-xs font-medium text-zinc-900">Recruiter</p>
        <p className="px-2 text-[11px] text-zinc-400">Ruang kerja seleksi</p>
      </div>
    </aside>
  );
}