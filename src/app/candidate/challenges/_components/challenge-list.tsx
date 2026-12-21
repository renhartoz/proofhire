"use client";

import type {
  CandidateApplicationStatus,
  CandidateChallengeListItem,
} from "../_lib/challenge-adapter";

interface ChallengeListProps {
  items: CandidateChallengeListItem[];
  selectedId: string | null;
  onSelect: (challengeId: string) => void;
}

function ApplicationStatusBadge({
  status,
  isSelected,
}: {
  status: CandidateApplicationStatus | null;
  isSelected: boolean;
}) {
  if (!status) {
    return null;
  }

  if (status === "BERJALAN") {
    return (
      <span
        className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
          isSelected
            ? "border-white/20 bg-white/10 text-zinc-100"
            : "border-zinc-200/80 bg-white text-zinc-700"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
        Lamaran berjalan
      </span>
    );
  }

  if (status === "GUGUR") {
    return (
      <span
        className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
          isSelected ? "bg-red-400/15 text-red-200" : "bg-red-50 text-red-700"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
        Gugur
      </span>
    );
  }

  return (
    <span
      className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
        isSelected ? "bg-emerald-400/15 text-emerald-200" : "bg-emerald-50 text-emerald-700"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
      Diterima
    </span>
  );
}

export function ChallengeList({ items, selectedId, onSelect }: ChallengeListProps) {
  return (
    <nav aria-label="Daftar tantangan" className="flex flex-col gap-1.5">
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <button
            aria-current={isSelected ? "true" : undefined}
            className={`group w-full cursor-pointer rounded-2xl px-4 py-3.5 text-left transition-all ${
              isSelected
                ? "bg-zinc-900 text-white shadow-sm"
                : "bg-transparent hover:bg-zinc-50"
            }`}
            key={item.id}
            onClick={() => onSelect(item.id)}
            type="button"
          >
            <span
              className={`block text-[13px] font-semibold leading-snug ${
                isSelected ? "text-white" : "text-zinc-900"
              }`}
            >
              {item.title}
            </span>
            <span
              className={`mt-0.5 block text-xs ${isSelected ? "text-zinc-400" : "text-zinc-500"}`}
            >
              {item.position}
            </span>
            <ApplicationStatusBadge status={item.applicationStatus} isSelected={isSelected} />
          </button>
        );
      })}
    </nav>
  );
}
