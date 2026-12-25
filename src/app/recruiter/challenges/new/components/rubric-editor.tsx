"use client";

import { Plus, X } from "lucide-react";
import type { CriterionDraft } from "./type";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface RubricEditorProps {
  criteria: CriterionDraft[];
  totalWeight: number;
  disabled: boolean;
  onAdd: () => void;
  onRemove: (key: string) => void;
  onChange: (key: string, field: "name" | "weight" | "minScore", value: string) => void;
}

export function RubricEditor({
  criteria,
  totalWeight,
  disabled,
  onAdd,
  onRemove,
  onChange,
}: RubricEditorProps) {
  const isWeightValid = totalWeight === 100;
  const weightDiff = 100 - totalWeight;
  const progressWidth = Math.max(0, Math.min(100, totalWeight));

  return (
    <section className="space-y-4 rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Rubrik penilaian</h3>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Setiap kriteria memiliki bobot dalam persen dan nilai minimum 1–5. Total bobot
          tahap ini harus 100%.
        </p>
      </div>

      {/* Header Kolom */}
      <div className="hidden grid-cols-12 gap-2 px-1 text-xs font-medium text-muted-foreground sm:grid">
        <span className="col-span-6">Nama kriteria</span>
        <span className="col-span-3">Bobot</span>
        <span className="col-span-2">Minimum</span>
        <span className="col-span-1 text-right" aria-hidden="true" />
      </div>

      {/* Baris Kriteria */}
      <div className="space-y-2.5">
        {criteria.map((criterion, index) => (
          <div
            key={criterion.key}
            className="grid grid-cols-12 items-center gap-2 rounded-xl border border-border bg-card p-2.5 transition focus-within:border-brand-border"
          >
            <div className="col-span-12 min-w-0 sm:col-span-6">
              <Input
                type="text"
                aria-label={`Nama kriteria ${index + 1}`}
                className="h-10 rounded-xl"
                disabled={disabled}
                value={criterion.name}
                onChange={(e) => onChange(criterion.key, "name", e.target.value)}
                placeholder={`Kriteria ${index + 1} (mis. Kualitas Kode)`}
              />
            </div>

            <div className="relative col-span-5 min-w-0 sm:col-span-3">
              <Input
                type="number"
                aria-label={`Bobot kriteria ${index + 1}`}
                min={1}
                max={100}
                step={1}
                disabled={disabled}
                value={criterion.weight}
                onChange={(e) => onChange(criterion.key, "weight", e.target.value)}
                className="h-10 rounded-xl pr-7 font-mono tabular-nums"
              />
              <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                %
              </span>
            </div>

            <div className="col-span-4 min-w-0 sm:col-span-2">
              <Input
                type="number"
                aria-label={`Nilai minimum kriteria ${index + 1}`}
                min={1}
                max={5}
                step={1}
                disabled={disabled}
                value={criterion.minScore}
                onChange={(e) => onChange(criterion.key, "minScore", e.target.value)}
                className="h-10 rounded-xl px-2 font-mono tabular-nums"
              />
            </div>

            <div className="col-span-3 flex justify-end sm:col-span-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={disabled || criteria.length <= 1}
                onClick={() => onRemove(criterion.key)}
                aria-label={`Hapus kriteria ${index + 1}`}
                className="size-10 rounded-xl text-muted-foreground hover:text-destructive-fg"
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      {/* Tombol Tambah Kriteria */}
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={onAdd}
        className="h-10 w-full rounded-xl border-dashed sm:w-auto"
      >
        <Plus aria-hidden="true" className="size-4" />
        <span>Tambah kriteria</span>
      </Button>

      {/* Baris Total Bobot */}
      <div className="rounded-xl border border-border bg-card px-4 py-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-medium text-foreground">Total bobot tahap ini</span>
          <span
            className={cn(
              "font-mono font-semibold tabular-nums",
              isWeightValid ? "text-success-fg" : "text-destructive-fg"
            )}
          >
            {totalWeight}%
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className={cn(
              "h-full rounded-full transition-[width]",
              isWeightValid ? "bg-success-fg" : "bg-destructive"
            )}
            style={{ width: `${progressWidth}%` }}
          />
        </div>

        {!isWeightValid ? (
          <p className="mt-2 text-xs text-destructive-fg">
            {weightDiff > 0
              ? `Total bobot harus tepat 100% (masih kurang ${weightDiff}%).`
              : `Total bobot harus tepat 100% (kelebihan ${Math.abs(weightDiff)}%).`}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">Total bobot sudah tepat 100%.</p>
        )}
      </div>
    </section>
  );
}
