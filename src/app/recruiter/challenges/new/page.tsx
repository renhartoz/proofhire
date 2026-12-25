"use client";

import { Plus } from "lucide-react";
import { useRef, useState, type SubmitEvent } from "react";
import { AppShell } from "@/components/app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { ApiClientError, apiFetch } from "@/lib/api-client";
import type { ErrorDetail } from "@/lib/errors";
import { StageEditor } from "./components/stage-editor";
import type {
  CreateChallengeResponse,
  CreatedChallenge,
  CriterionDraft,
  StageDraft,
} from "./components/type";

function createCriterionRow(
  seed: number,
  name = "",
  weight = "",
  minScore = "1",
): CriterionDraft {
  return {
    key: `criterion-${seed}`,
    name,
    weight,
    minScore,
  };
}

function createStageDraft(
  seed: number,
  index: number,
  options: {
    name?: string;
    passThreshold?: string;
    criteria?: CriterionDraft[];
  } = {},
): StageDraft {
  return {
    key: `stage-${seed}`,
    name: options.name ?? `Tahap ${index + 1}`,
    instructions: "",
    passThreshold: options.passThreshold ?? "70",
    criteria: options.criteria ?? [],
  };
}

function calculateWeight(criteria: CriterionDraft[]): number {
  return criteria.reduce((sum, item) => {
    const parsed = item.weight.trim() === "" ? 0 : Number(item.weight);
    return sum + (Number.isFinite(parsed) ? parsed : 0);
  }, 0);
}

const INITIAL_STAGE_SEED = 1;
const INITIAL_CRITERION_COUNT = 3;

function createInitialStages(): StageDraft[] {
  return [
    createStageDraft(INITIAL_STAGE_SEED, 0, {
      name: "Penyaringan",
      passThreshold: "70",
      criteria: [
        createCriterionRow(1, "Kesesuaian Fungsional", "40", "1"),
        createCriterionRow(2, "Kualitas & Struktur Kode", "35", "1"),
        createCriterionRow(3, "Dokumentasi & Penjelasan", "25", "1"),
      ],
    }),
  ];
}

export default function NewChallengePage() {
  const [title, setTitle] = useState("");
  const [position, setPosition] = useState("");
  const [description, setDescription] = useState("");
  const [stages, setStages] = useState<StageDraft[]>(createInitialStages);
  const nextStageSeed = useRef(INITIAL_STAGE_SEED + 1);
  const nextCriterionSeed = useRef(INITIAL_CRITERION_COUNT + 1);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ErrorDetail[]>([]);
  const [savedChallenge, setSavedChallenge] = useState<CreatedChallenge | null>(null);

  const totalWeightByStage = stages.reduce<Record<string, number>>((acc, stage) => {
    acc[stage.key] = calculateWeight(stage.criteria);
    return acc;
  }, {});

  const hasInvalidWeight = stages.some((stage) => totalWeightByStage[stage.key] !== 100);
  const canSubmit = !isSubmitting && stages.length > 0 && !hasInvalidWeight;

  function resetForm() {
    setTitle("");
    setPosition("");
    setDescription("");
    setStages(createInitialStages());
    nextStageSeed.current = INITIAL_STAGE_SEED + 1;
    nextCriterionSeed.current = INITIAL_CRITERION_COUNT + 1;
  }

  function handleAddStage() {
    const stageSeed = nextStageSeed.current++;
    const criterionSeed = nextCriterionSeed.current++;
    setStages((prev) => [
      ...prev,
      createStageDraft(stageSeed, prev.length, {
        criteria: [createCriterionRow(criterionSeed, "", "100", "1")],
      }),
    ]);
  }

  function handleRemoveStage(stageKey: string) {
    setStages((prev) => (prev.length > 1 ? prev.filter((stage) => stage.key !== stageKey) : prev));
  }

  function handleStageChange(
    stageKey: string,
    field: "name" | "instructions" | "passThreshold",
    value: string,
  ) {
    setStages((prev) =>
      prev.map((stage) => (stage.key === stageKey ? { ...stage, [field]: value } : stage)),
    );
  }

  function handleAddCriterion(stageKey: string) {
    const criterionSeed = nextCriterionSeed.current++;
    setStages((prev) =>
      prev.map((stage) => {
        if (stage.key !== stageKey) {
          return stage;
        }
        const totalWeight = calculateWeight(stage.criteria);
        const remaining = Math.max(0, 100 - totalWeight);
        return {
          ...stage,
          criteria: [
            ...stage.criteria,
            createCriterionRow(
              criterionSeed,
              "",
              remaining > 0 ? String(remaining) : "",
              "1",
            ),
          ],
        };
      }),
    );
  }

  function handleRemoveCriterion(stageKey: string, criterionKey: string) {
    setStages((prev) =>
      prev.map((stage) =>
        stage.key === stageKey && stage.criteria.length > 1
          ? { ...stage, criteria: stage.criteria.filter((item) => item.key !== criterionKey) }
          : stage,
      ),
    );
  }

  function handleCriterionChange(
    stageKey: string,
    criterionKey: string,
    field: "name" | "weight" | "minScore",
    value: string,
  ) {
    setStages((prev) =>
      prev.map((stage) =>
        stage.key === stageKey
          ? {
              ...stage,
              criteria: stage.criteria.map((item) =>
                item.key === criterionKey ? { ...item, [field]: value } : item,
              ),
            }
          : stage,
      ),
    );
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    setErrorDetails([]);
    setSavedChallenge(null);

    try {
      const data = await apiFetch<CreateChallengeResponse>("/api/challenges", {
        method: "POST",
        body: JSON.stringify({
          title,
          position,
          description,
          stages: stages.map((stage) => ({
            name: stage.name,
            instructions: stage.instructions,
            passThreshold: Number(stage.passThreshold),
            criteria: stage.criteria.map((c) => ({
              name: c.name,
              weight: Number(c.weight),
              minScore: Number(c.minScore),
            })),
          })),
        }),
      });

      setSavedChallenge(data.challenge);
      resetForm();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setErrorMessage(
          error.message || "Tantangan gagal disimpan. Periksa koneksi, lalu coba lagi.",
        );
        setErrorDetails(error.details ?? []);
      } else {
        setErrorMessage("Tantangan gagal disimpan. Periksa koneksi, lalu coba lagi.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const savedTotalCriteria =
    savedChallenge?.stages.reduce((sum, stage) => sum + stage.criteria.length, 0) ?? 0;

  return (
    <AppShell role="RECRUITER">
      <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mx-auto w-full max-w-4xl">
          <header className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Buat tantangan
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Tantangan hanya dapat dilihat dan dikelola olehmu.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Informasi Tantangan */}
            <Card className="rounded-2xl">
              <CardHeader>
                <CardTitle className="text-base font-semibold">Informasi tantangan</CardTitle>
                <CardDescription>
                  Tantangan dapat berisi satu atau lebih tahap pengerjaan.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="title">Judul tantangan</Label>
                  <Input
                    id="title"
                    type="text"
                    className="h-11 rounded-xl"
                    disabled={isSubmitting}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Bangun REST API Manajemen Tugas"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="position">Posisi yang dituju</Label>
                  <Input
                    id="position"
                    type="text"
                    className="h-11 rounded-xl"
                    disabled={isSubmitting}
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Contoh: Junior Backend Engineer"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="description">Deskripsi</Label>
                  <Textarea
                    id="description"
                    className="rounded-xl"
                    rows={3}
                    disabled={isSubmitting}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ringkasan konteks tantangan dan ruang lingkup pekerjaan..."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Daftar Tahap */}
            <div className="space-y-6">
              {stages.map((stage, index) => (
                <StageEditor
                  key={stage.key}
                  stage={stage}
                  index={index}
                  totalStages={stages.length}
                  totalWeight={totalWeightByStage[stage.key] ?? 0}
                  disabled={isSubmitting}
                  onStageChange={(field, value) => handleStageChange(stage.key, field, value)}
                  onAddCriterion={() => handleAddCriterion(stage.key)}
                  onRemoveCriterion={(criterionKey) =>
                    handleRemoveCriterion(stage.key, criterionKey)
                  }
                  onCriterionChange={(criterionKey, field, value) =>
                    handleCriterionChange(stage.key, criterionKey, field, value)
                  }
                  onRemoveStage={() => handleRemoveStage(stage.key)}
                />
              ))}
            </div>

            {/* Tombol Tambah Tahap */}
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={handleAddStage}
              className="h-12 w-full rounded-xl border-dashed"
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>Tambah tahap</span>
            </Button>

            {/* State Sukses */}
            {savedChallenge ? (
              <Alert variant="success" className="rounded-xl">
                <AlertTitle>
                  Tantangan {savedChallenge.title} berhasil disimpan
                </AlertTitle>
                <AlertDescription className="text-success-fg">
                  {savedChallenge.position} · {savedChallenge.stages.length} tahap ·{" "}
                  {savedTotalCriteria} kriteria
                </AlertDescription>
              </Alert>
            ) : null}

            {/* State Error & Aksi Simpan */}
            <div>
              {errorMessage ? (
                <Alert variant="destructive" className="rounded-xl">
                  <AlertTitle>{errorMessage}</AlertTitle>
                  {errorDetails.length > 0 ? (
                    <AlertDescription>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {errorDetails.map((detail, idx) => (
                          <li key={`${detail.field}-${idx}`}>{detail.message}</li>
                        ))}
                      </ul>
                    </AlertDescription>
                  ) : null}
                </Alert>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                {hasInvalidWeight ? (
                  <p className="text-sm text-destructive-fg">
                    Perbaiki total bobot setiap tahap hingga tepat 100% sebelum menyimpan.
                  </p>
                ) : null}
                <Button type="submit" disabled={!canSubmit} className="h-11 min-w-40 rounded-xl px-6">
                  {isSubmitting ? "Menyimpan..." : "Simpan tantangan"}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </main>
    </AppShell>
  );
}
