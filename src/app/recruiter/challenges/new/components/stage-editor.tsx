"use client";

import { Trash2 } from "lucide-react";
import { RubricEditor } from "./rubric-editor";
import type { StageDraft } from "./type";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
    <Card className="rounded-2xl">
      <CardHeader className="gap-2 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-1.5">
          <Badge
            variant="outline"
            className="border-brand-border bg-brand-muted text-brand"
          >
            Tahap {stageNumber}
          </Badge>
          <CardTitle className="text-base font-semibold">
            {stage.name.trim() || `Tahap ${stageNumber}`}
          </CardTitle>
          <CardDescription>
            Satu tahap pengerjaan dengan ambang lulus dan rubrik penilaiannya sendiri.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled || totalStages <= 1}
          onClick={onRemoveStage}
          aria-label={`Hapus tahap ${stageNumber}`}
          className="h-10 justify-self-start rounded-xl px-3 text-muted-foreground hover:text-destructive-fg sm:justify-self-end"
        >
          <Trash2 aria-hidden="true" className="size-4" />
          <span>Hapus tahap</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-12">
          <div className="space-y-1.5 sm:col-span-7">
            <Label htmlFor={nameId}>Nama tahap</Label>
            <Input
              id={nameId}
              type="text"
              className="h-11 rounded-xl"
              disabled={disabled}
              value={stage.name}
              onChange={(e) => onStageChange("name", e.target.value)}
              placeholder={`Tahap ${stageNumber} (mis. Penyaringan)`}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-5">
            <Label htmlFor={thresholdId}>Ambang lulus</Label>
            <div className="relative">
              <Input
                id={thresholdId}
                type="number"
                min={0}
                max={100}
                step={1}
                disabled={disabled}
                value={stage.passThreshold}
                onChange={(e) => onStageChange("passThreshold", e.target.value)}
                placeholder="70"
                className="h-11 rounded-xl pr-8 font-mono tabular-nums"
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                %
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Nilai minimum 0–100 agar kandidat lulus.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={instructionsId}>Instruksi tugas</Label>
          <Textarea
            id={instructionsId}
            className="rounded-xl"
            rows={4}
            disabled={disabled}
            value={stage.instructions}
            onChange={(e) => onStageChange("instructions", e.target.value)}
            placeholder="Langkah pengerjaan, spesifikasi teknis, dan kriteria repository..."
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
      </CardContent>
    </Card>
  );
}
