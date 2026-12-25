"use client";

import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ChallengeErrorStateProps {
  onRetry: () => void;
}

export function ChallengeErrorState({ onRetry }: ChallengeErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-14 text-center">
      <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-destructive-bg text-destructive-fg">
        <CircleAlert aria-hidden="true" className="size-5" />
      </div>
      <h2 className="text-base font-semibold text-foreground">Tantangan gagal dimuat</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        Terjadi kesalahan saat mengambil data.
      </p>
      <Button variant="outline" className="mt-5 h-11 rounded-xl px-5" onClick={onRetry} type="button">
        Coba lagi
      </Button>
    </div>
  );
}
