"use client";

import type {
  CandidateApplicationStatus,
  CandidateChallengeListItem,
} from "../_lib/challenge-adapter";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface ChallengeListProps {
  items: CandidateChallengeListItem[];
  selectedId: string | null;
  onSelect: (challengeId: string) => void;
}

function ApplicationStatusBadge({
  status,
}: {
  status: CandidateApplicationStatus | null;
}) {
  if (!status) {
    return null;
  }

  if (status === "BERJALAN") {
    return (
      <Badge variant="warning" className="mt-2">
        Sudah dilamar
      </Badge>
    );
  }

  if (status === "GUGUR") {
    return (
      <Badge variant="destructive" className="mt-2">
        Gugur
      </Badge>
    );
  }

  return (
    <Badge variant="success" className="mt-2">
      Diterima
    </Badge>
  );
}

export function ChallengeList({ items, selectedId, onSelect }: ChallengeListProps) {
  return (
    <nav aria-label="Daftar tantangan" className="flex flex-col gap-1">
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        return (
          <button
            aria-current={isSelected ? "true" : undefined}
            className={cn(
              "w-full rounded-md border px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              isSelected
                ? "border-border bg-secondary text-foreground"
                : "border-transparent hover:bg-muted"
            )}
            key={item.id}
            onClick={() => onSelect(item.id)}
            type="button"
          >
            <span className="block text-sm leading-snug font-medium">
              {item.title}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {item.position}
            </span>
            <ApplicationStatusBadge status={item.applicationStatus} />
          </button>
        );
      })}
    </nav>
  );
}
