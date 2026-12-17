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

function ApplicationStatusBadge({ status }: { status: CandidateApplicationStatus | null }) {
  if (!status) {
    return null;
  }

  if (status === "APPLIED") {
    return (
      <span className="mt-2 inline-flex items-center rounded-full border border-zinc-200/80 bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-700">
        Sudah dilamar
      </span>
    );
  }

  // SUBMITTED dan ASSESSED sama-sama tampil sebagai "Karya terkirim" tanpa membocorkan skor
  return (
    <span className="mt-2 inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
      Karya terkirim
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
            className={`w-full cursor-pointer rounded-xl px-3.5 py-3 text-left transition-colors ${
              isSelected ? "bg-stone-100" : "bg-transparent hover:bg-stone-50"
            }`}
            key={item.id}
            onClick={() => onSelect(item.id)}
            type="button"
          >
            <span className="block text-[13px] font-semibold leading-snug text-zinc-900">
              {item.title}
            </span>
            <span className="mt-0.5 block text-xs text-zinc-500">{item.position}</span>
            <ApplicationStatusBadge status={item.applicationStatus} />
          </button>
        );
      })}
    </nav>
  );
}
