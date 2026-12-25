"use client";

import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ApplicationSummaryError({ error, reset }: ErrorProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-12 text-foreground">
      <Card className="w-full max-w-md rounded-2xl text-center">
        <CardContent>
          <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-destructive-bg text-destructive-fg">
            <CircleAlert aria-hidden="true" className="size-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-foreground">Gagal memuat data</h1>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {error.message || "Terjadi kesalahan saat mengambil data."}
          </p>
          <Button variant="outline" className="mt-5 h-11 rounded-xl px-5" onClick={() => reset()}>
            Coba lagi
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
