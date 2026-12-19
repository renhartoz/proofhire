"use client";

import { useRef, useState, type SubmitEvent } from "react";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import type { ErrorDetail } from "@/lib/errors";
import { RecruiterSidebar } from "./components/recruiter-sidebar";
import { RubricEditor } from "./components/rubric-editor";
import type {
  CreateChallengeResponse,
  CreatedChallenge,
  CriterionDraft,
} from "./components/type";

function createCriterionRow(seed: number, name = "", weight = ""): CriterionDraft {
  return {
    key: `criterion-${seed}`,
    name,
    weight,
  };
}

const DEFAULT_CRITERIA: CriterionDraft[] = [
  createCriterionRow(1, "Kesesuaian Fungsional", "40"),
  createCriterionRow(2, "Kualitas & Struktur Kode", "35"),
  createCriterionRow(3, "Dokumentasi & Penjelasan", "25"),
];

export default function NewChallengePage() {
  const [title, setTitle] = useState("");
  const [position, setPosition] = useState("");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState<CriterionDraft[]>(DEFAULT_CRITERIA);
  const nextCriterionSeed = useRef(DEFAULT_CRITERIA.length + 1);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<ErrorDetail[]>([]);
  const [savedChallenge, setSavedChallenge] = useState<CreatedChallenge | null>(null);

  const totalWeight = criteria.reduce((sum, item) => {
    const parsed = item.weight.trim() === "" ? 0 : Number(item.weight);
    return sum + (Number.isFinite(parsed) ? parsed : 0);
  }, 0);

  function handleAddCriterion() {
    const remaining = Math.max(0, 100 - totalWeight);
    const nextSeed = nextCriterionSeed.current++;
    setCriteria((prev) => [
      ...prev,
      createCriterionRow(nextSeed, "", remaining > 0 ? String(remaining) : ""),
    ]);
  }

  function handleRemoveCriterion(key: string) {
    setCriteria((prev) => (prev.length > 1 ? prev.filter((item) => item.key !== key) : prev));
  }

  function handleCriterionChange(
    key: string,
    field: "name" | "weight",
    value: string,
  ) {
    setCriteria((prev) =>
      prev.map((item) => (item.key === key ? { ...item, [field]: value } : item)),
    );
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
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
          stage: {
            name: "Tahap 1",
            instructions,
          },
          criteria: criteria.map((item) => ({
            name: item.name,
            weight: Number(item.weight),
          })),
        }),
      });

      setSavedChallenge(data.challenge);
      setTitle("");
      setPosition("");
      setDescription("");
      setInstructions("");
      const firstSeed = nextCriterionSeed.current++;
      const secondSeed = nextCriterionSeed.current++;
      setCriteria([
        createCriterionRow(firstSeed, "", "50"),
        createCriterionRow(secondSeed, "", "50"),
      ]);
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

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900 md:flex">
      <RecruiterSidebar activePath="/recruiter/challenges/new" />

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-3xl">
          <header className="animate-rise mb-8">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-emerald-600 uppercase">
              Ruang kerja recruiter
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Buat tantangan
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
              Tantangan hanya dapat dilihat dan dikelola olehmu.
            </p>
          </header>

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Informasi Tantangan */}
            <section className="animate-rise rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] sm:p-8 space-y-5">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Informasi tantangan</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Tantangan berisi satu tahap pengerjaan.
                </p>
              </div>
              <div>
                <label htmlFor="title" className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Judul tantangan
                </label>
                <input
                  id="title"
                  type="text"
                  disabled={isSubmitting}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Bangun REST API Manajemen Tugas"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
                />
              </div>

              <div>
                <label htmlFor="position" className="mb-1.5 block text-xs font-medium text-zinc-700">
                  Posisi yang dituju
                </label>
                <input
                  id="position"
                  type="text"
                  disabled={isSubmitting}
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="Contoh: Junior Backend Engineer"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
                />
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="mb-1.5 block text-xs font-medium text-zinc-700"
                >
                  Deskripsi
                </label>
                <textarea
                  id="description"
                  rows={3}
                  disabled={isSubmitting}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ringkasan konteks tantangan dan ruang lingkup pekerjaan..."
                  className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
                />
              </div>

              <div>
                <label
                  htmlFor="instructions"
                  className="block text-xs font-medium text-zinc-700"
                >
                  Instruksi Tugas
                </label>
                <p className="mt-1 mb-1.5 text-xs font-light text-zinc-600">
                  Instruksi untuk tahap 1.
                </p>
                <textarea
                  id="instructions"
                  rows={4}
                  disabled={isSubmitting}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Langkah pengerjaan, spesifikasi teknis, dan kriteria repository..."
                  className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-900 shadow-sm transition placeholder:text-zinc-400 focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:opacity-70"
                />
              </div>
            </section>

            {/* Rubrik Penilaian */}
            <RubricEditor
              criteria={criteria}
              totalWeight={totalWeight}
              disabled={isSubmitting}
              onAdd={handleAddCriterion}
              onRemove={handleRemoveCriterion}
              onChange={handleCriterionChange}
            />

            {/* State Sukses */}
            {savedChallenge ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
              >
                Tantangan <strong>{savedChallenge.title}</strong> ({savedChallenge.position})
                berhasil disimpan dengan {savedChallenge.stages[0]?.criteria.length ?? 0} kriteria.
              </div>
            ) : null}

            {/* State Error & Aksi Simpan */}
            <div>
              {errorMessage ? (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg bg-[#FDF0F0] px-4 py-3"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#C62828]"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <div className="text-sm text-[#C62828]">
                    <p>{errorMessage}</p>
                    {errorDetails.length > 0 ? (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs text-[#C62828]">
                        {errorDetails.map((detail, idx) => (
                          <li key={`${detail.field}-${idx}`}>{detail.message}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {/* Aksi Simpan */}
              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting || totalWeight !== 100}
                  className={`rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-[0_12px_28px_-14px_rgba(24,24,27,0.8)] transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-50 disabled:hover:bg-zinc-900 ${
                    isSubmitting ? "cursor-wait" : "disabled:cursor-not-allowed"
                  }`}
                >
                  {isSubmitting ? "Menyimpan..." : "Simpan tantangan"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
