"use client";

import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ChallengeErrorStateProps {
  onRetry: () => void;
}

export function ChallengeErrorState({ onRetry }: ChallengeErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-card px-6 py-14 text-center">
      <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <CircleAlert aria-hidden="true" className="size-5" />
      </div>
      <h2 className="text-sm font-semibold text-foreground">Tantangan gagal dimuat</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Terjadi kesalahan saat mengambil data.
      </p>
      <Button variant="outline" className="mt-4" onClick={onRetry} type="button">
        Coba lagi
      </Button>
    </div>
  );
}
