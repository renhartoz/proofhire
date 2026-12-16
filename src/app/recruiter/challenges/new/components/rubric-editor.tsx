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
    <section className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900">Rubrik penilaian</h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          Setiap kriteria memiliki bobot dalam persen. Total bobot harus 100%.
        </p>
      </div>

      {/* Header Kolom */}
      <div className="grid grid-cols-12 gap-2 px-1 text-xs font-medium text-zinc-500">
        <span className="col-span-8 font-sans ">Nama Kriteria</span>
        <span className="col-span-3">Bobot</span>
        <span className="col-span-1 text-right" aria-hidden="true" />
      </div>

      {/* Baris Kriteria */}
      <div className="space-y-2.5">
        {criteria.map((criterion, index) => (
          <div
            key={criterion.key}
            className="rounded-lg border border-zinc-200 bg-white p-3 transition focus-within:border-zinc-400"
          >
            <div className="grid grid-cols-12 items-center gap-2">
              <div className="col-span-8">
                <input
                  type="text"
                  aria-label={`Nama kriteria ${index + 1}`}
                  disabled={disabled}
                  value={criterion.name}
                  onChange={(e) => onChange(criterion.key, "name", e.target.value)}
                  placeholder={`Kriteria ${index + 1} (mis. Kualitas Kode)`}
                  className="w-full rounded-md border border-zinc-200 px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none disabled:bg-zinc-50"
                />
              </div>

              <div className="relative col-span-3">
                <input
                  type="number"
                  aria-label={`Bobot kriteria ${index + 1}`}
                  min={1}
                  max={100}
                  step={1}
                  disabled={disabled}
                  value={criterion.weight}
                  onChange={(e) => onChange(criterion.key, "weight", e.target.value)}
                  className="w-full rounded-md border border-zinc-200 py-1.5 pr-7 pl-3 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:bg-zinc-50"
                />
                <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-zinc-400">
                  %
                </span>
              </div>

              <div className="col-span-1 flex justify-end">
                <button
                  type="button"
                  disabled={disabled || criteria.length <= 1}
                  onClick={() => onRemove(criterion.key)}
                  aria-label={`Hapus kriteria ${index + 1}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tombol Tambah Kriteria */}
      <button
        type="button"
        disabled={disabled}
        onClick={onAdd}
        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:opacity-50"
      >
        <span>+</span>
        <span>Tambah kriteria</span>
      </button>

      {/* Baris Total Bobot (sesuai state validasi Figma) */}
      <div className="border-t border-zinc-200 pt-3">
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
