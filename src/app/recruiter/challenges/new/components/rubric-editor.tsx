"use client";

import type { CriterionDraft } from "./type";

interface RubricEditorProps {
  criteria: CriterionDraft[];
  totalWeight: number;
  disabled: boolean;
  onAdd: () => void;
  onRemove: (key: string) => void;
  onChange: (key: string, field: "name" | "weight", value: string) => void;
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

  return (
    <section className="animate-rise space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] sm:p-8">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900">Rubrik penilaian</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Setiap kriteria memiliki bobot dalam persen. Total bobot harus 100%.
        </p>
      </div>

      {/* Header Kolom */}
      <div className="hidden grid-cols-12 gap-2 px-1 text-xs font-medium text-zinc-500 sm:grid">
        <span className="col-span-8">Nama Kriteria</span>
        <span className="col-span-3">Bobot</span>
        <span className="col-span-1 text-right" aria-hidden="true" />
      </div>

      {/* Baris Kriteria */}
      <div className="space-y-2.5">
        {criteria.map((criterion, index) => (
          <div
            key={criterion.key}
            className="grid grid-cols-[minmax(0,1fr)_84px_32px] items-center gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/60 p-3 transition focus-within:border-zinc-400 focus-within:bg-white sm:grid-cols-12"
          >
            <div className="min-w-0 sm:col-span-8">
              <input
                type="text"
                aria-label={`Nama kriteria ${index + 1}`}
                disabled={disabled}
                value={criterion.name}
                onChange={(e) => onChange(criterion.key, "name", e.target.value)}
                placeholder={`Kriteria ${index + 1} (mis. Kualitas Kode)`}
                className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50"
              />
            </div>

            <div className="relative sm:col-span-3">
              <input
                type="number"
                aria-label={`Bobot kriteria ${index + 1}`}
                min={1}
                max={100}
                step={1}
                disabled={disabled}
                value={criterion.weight}
                onChange={(e) => onChange(criterion.key, "weight", e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-7 pl-3 text-sm text-zinc-900 shadow-sm transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-zinc-400">
                %
              </span>
            </div>

            <div className="flex justify-end sm:col-span-1">
              <button
                type="button"
                disabled={disabled || criteria.length <= 1}
                onClick={() => onRemove(criterion.key)}
                aria-label={`Hapus kriteria ${index + 1}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-30"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Tombol Tambah Kriteria */}
      <button
        type="button"
        disabled={disabled}
        onClick={onAdd}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 px-3 py-2 text-xs font-medium text-zinc-600 transition hover:border-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 disabled:opacity-50 sm:w-auto"
      >
        <span>+</span>
        <span>Tambah kriteria</span>
      </button>

      {/* Baris Total Bobot */}
      <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 px-4 py-3">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-zinc-700">Total bobot</span>
          <span
            className={`font-semibold tabular-nums ${
              isWeightValid ? "text-emerald-700" : "text-red-600"
            }`}
          >
            {totalWeight}%
          </span>
        </div>

        {!isWeightValid ? (
          <p className="mt-1 text-xs text-red-600">
            {weightDiff > 0
              ? `Total bobot harus tepat 100% (masih kurang ${weightDiff}%).`
              : `Total bobot harus tepat 100% (kelebihan ${Math.abs(weightDiff)}%).`}
          </p>
        ) : (
          <p className="mt-1 text-xs text-zinc-500">Total bobot sudah tepat 100%.</p>
        )}
      </div>
    </section>
  );
}
