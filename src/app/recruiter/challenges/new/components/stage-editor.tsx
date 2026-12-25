"use client";

import { RubricEditor } from "./rubric-editor";
import type { StageDraft } from "./type";

interface StageEditorProps {
  stage: StageDraft;
  index: number;
  totalStages: number;
  totalWeight: number;
  disabled: boolean;
  onStageChange: (field: "name" | "instructions" | "passThreshold", value: string) => void;
  onAddCriterion: () => void;
  onRemoveCriterion: (criterionKey: string) => void;
  onCriterionChange: (
    criterionKey: string,
    field: "name" | "weight" | "minScore",
    value: string,
  ) => void;
  onRemoveStage: () => void;
}

export function StageEditor({
  stage,
  index,
  totalStages,
  totalWeight,
  disabled,
  onStageChange,
  onAddCriterion,
  onRemoveCriterion,
  onCriterionChange,
  onRemoveStage,
}: StageEditorProps) {
  const stageNumber = index + 1;
  const nameId = `stage-${stage.key}-name`;
  const thresholdId = `stage-${stage.key}-pass-threshold`;
  const instructionsId = `stage-${stage.key}-instructions`;

  return (
    <section className="animate-rise space-y-5 rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-emerald-600 uppercase">
            Tahap {stageNumber}
          </p>
          <h2 className="mt-1 text-sm font-semibold text-zinc-900">
            {stage.name.trim() || `Tahap ${stageNumber}`}
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Satu tahap pengerjaan dengan ambang lulus dan rubrik penilaiannya sendiri.
          </p>
        </div>
        <button
          type="button"
          disabled={disabled || totalStages <= 1}
          onClick={onRemoveStage}
          aria-label={`Hapus tahap ${stageNumber}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-zinc-200 disabled:hover:bg-transparent disabled:hover:text-zinc-500"
        >
          <span aria-hidden="true">×</span>
          <span>Hapus tahap</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-12">
        <div className="sm:col-span-7">
          <label htmlFor={nameId} className="mb-1.5 block text-xs font-medium text-zinc-700">
            Nama tahap
          </label>
          <input
            id={nameId}
            type="text"
            disabled={disabled}
            value={stage.name}
            onChange={(e) => onStageChange("name", e.target.value)}
            placeholder={`Tahap ${stageNumber} (mis. Penyaringan)`}
            className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
          />
        </div>

        <div className="sm:col-span-5">
          <label htmlFor={thresholdId} className="mb-1.5 block text-xs font-medium text-zinc-700">
            Ambang lulus
          </label>
          <div className="relative">
            <input
              id={thresholdId}
              type="number"
              min={0}
              max={100}
              step={1}
              disabled={disabled}
              value={stage.passThreshold}
              onChange={(e) => onStageChange("passThreshold", e.target.value)}
              placeholder="70"
              className="w-full rounded-xl border border-zinc-200 bg-white py-2.5 pr-8 pl-4 text-sm text-zinc-900 shadow-sm transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs text-zinc-400">
              %
            </span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">Nilai minimum 0–100 agar kandidat lulus.</p>
        </div>
      </div>

      <div>
        <label htmlFor={instructionsId} className="mb-1.5 block text-xs font-medium text-zinc-700">
          Instruksi tugas
        </label>
        <textarea
          id={instructionsId}
          rows={4}
          disabled={disabled}
          value={stage.instructions}
          onChange={(e) => onStageChange("instructions", e.target.value)}
          placeholder="Langkah pengerjaan, spesifikasi teknis, dan kriteria repository..."
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
        />
      </div>

      <RubricEditor
        criteria={stage.criteria}
        totalWeight={totalWeight}
        disabled={disabled}
        onAdd={onAddCriterion}
        onRemove={onRemoveCriterion}
        onChange={onCriterionChange}
      />
    </section>
  );
}
