"use client";

import { useEffect, useMemo, useState } from "react";
import { AiSummaryPanel } from "@/app/recruiter/assessments/_components/ai-summary-panel";
import { RecruiterSidebar } from "@/app/recruiter/challenges/new/components/recruiter-sidebar";
import { ApiClientError, apiFetch } from "@/lib/api-client";

interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: "CANDIDATE" | "RECRUITER";
}

interface CriterionItem {
  id: string;
  name: string;
  description?: string | null;
  weight: number;
  maxScore?: number;
}

interface StageInfo {
  id: string;
  name: string;
  order: number;
  criteria: CriterionItem[];
}

interface AssessmentScoreDetail {
  criterionId: string;
  score: number;
}

interface ExistingAssessment {
  id: string;
  totalScore: number | string;
  notes?: string | null;
  assessedAt?: string;
  scores?: AssessmentScoreDetail[];
}

interface SubmissionItem {
  id: string;
  candidateName: string;
  candidateEmail: string;
  repositoryUrl: string;
  summary: string;
  submittedAt?: string;
  status: "SUBMITTED" | "ASSESSED";
  assessment: ExistingAssessment | null;
  stageId?: string;
  stageName?: string;
  stageOrder?: number;
}

interface ChallengeSummary {
  id: string;
  title: string;
  position?: string;
}

interface AssessmentSubmitResponse {
  id: string;
  submissionId: string;
  totalScore: number;
  notes: string | null;
  assessedAt: string;
  scores: Array<{
    criterionId: string;
    score: number;
  }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractUser(raw: unknown): CurrentUser | null {
  if (!isRecord(raw)) return null;
  const target = isRecord(raw.user) ? raw.user : raw;
  if (
    typeof target.id === "string" &&
    typeof target.name === "string" &&
    typeof target.email === "string" &&
    (target.role === "CANDIDATE" || target.role === "RECRUITER")
  ) {
    return {
      id: target.id,
      name: target.name,
      email: target.email,
      role: target.role,
    };
  }
  return null;
}

function extractChallengeList(raw: unknown): ChallengeSummary[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.challenges)
      ? raw.challenges
      : [];

  return list
    .filter(isRecord)
    .filter((item) => typeof item.id === "string" && typeof item.title === "string")
    .map((item) => ({
      id: item.id as string,
      title: item.title as string,
      position: typeof item.position === "string" ? item.position : undefined,
    }));
}

function extractCriteria(rawStage: Record<string, unknown> | undefined): CriterionItem[] {
  if (!rawStage || !Array.isArray(rawStage.criteria)) return [];
  return rawStage.criteria
    .filter(isRecord)
    .filter(
      (c) =>
        typeof c.id === "string" &&
        typeof c.name === "string" &&
        typeof c.weight === "number",
    )
    .map((c) => ({
      id: c.id as string,
      name: c.name as string,
      description: typeof c.description === "string" ? c.description : null,
      weight: c.weight as number,
      maxScore: typeof c.maxScore === "number" ? c.maxScore : 5,
    }));
}

function parseAssessment(raw: unknown): ExistingAssessment | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  const rawScores = Array.isArray(raw.scores) ? raw.scores : [];
  const scores: AssessmentScoreDetail[] = rawScores
    .filter(isRecord)
    .filter(
      (s) => typeof s.criterionId === "string" && typeof s.score === "number",
    )
    .map((s) => ({
      criterionId: s.criterionId as string,
      score: s.score as number,
    }));

  return {
    id: raw.id,
    totalScore:
      typeof raw.totalScore === "number" || typeof raw.totalScore === "string"
        ? raw.totalScore
        : 0,
    notes: typeof raw.notes === "string" ? raw.notes : null,
    assessedAt: typeof raw.assessedAt === "string" ? raw.assessedAt : undefined,
    scores,
  };
}

function normalizeSubmissionRecord(
  sub: Record<string, unknown>,
  fallbackCandidate?: { name?: string; email?: string },
  stageById?: Map<string, StageInfo>,
): SubmissionItem | null {
  if (typeof sub.id !== "string") return null;

  const appObj = isRecord(sub.application) ? sub.application : undefined;
  const candObj =
    appObj && isRecord(appObj.candidate)
      ? appObj.candidate
      : isRecord(sub.candidate)
        ? sub.candidate
        : undefined;

  const candidateName =
    (candObj && typeof candObj.name === "string" ? candObj.name : undefined) ??
    fallbackCandidate?.name ??
    "Kandidat";
  const candidateEmail =
    (candObj && typeof candObj.email === "string" ? candObj.email : undefined) ??
    fallbackCandidate?.email ??
    "";

  const assessment = parseAssessment(sub.assessment);
  const stageId = typeof sub.stageId === "string" ? sub.stageId : undefined;
  const stage = stageId ? stageById?.get(stageId) : undefined;

  return {
    id: sub.id,
    candidateName,
    candidateEmail,
    repositoryUrl: typeof sub.repositoryUrl === "string" ? sub.repositoryUrl : "",
    summary: typeof sub.summary === "string" ? sub.summary : "",
    submittedAt: typeof sub.submittedAt === "string" ? sub.submittedAt : undefined,
    status: assessment !== null ? "ASSESSED" : "SUBMITTED",
    assessment,
    stageId,
    stageName: stage?.name,
    stageOrder: stage?.order,
  };
}

function extractChallengeDetail(raw: unknown): {
  stages: StageInfo[];
  submissions: SubmissionItem[];
} {
  if (!isRecord(raw)) return { stages: [], submissions: [] };
  const challenge = isRecord(raw.challenge) ? raw.challenge : raw;

  const rawStages = Array.isArray(challenge.stages)
    ? challenge.stages.filter(isRecord)
    : [];

  const stages: StageInfo[] = rawStages
    .filter((s) => typeof s.id === "string" && typeof s.name === "string")
    .map((s, index) => ({
      id: s.id as string,
      name: s.name as string,
      order: typeof s.order === "number" ? s.order : index + 1,
      criteria: extractCriteria(s),
    }));

  const stageById = new Map(stages.map((s) => [s.id, s]));

  const submissions: SubmissionItem[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (item: SubmissionItem | null) => {
    if (item && !seenIds.has(item.id)) {
      seenIds.add(item.id);
      submissions.push(item);
    }
  };

  if (Array.isArray(challenge.submissions)) {
    for (const entry of challenge.submissions) {
      if (isRecord(entry)) pushUnique(normalizeSubmissionRecord(entry, undefined, stageById));
    }
  }

  for (const rawStage of rawStages) {
    if (Array.isArray(rawStage.submissions)) {
      for (const entry of rawStage.submissions) {
        if (isRecord(entry)) pushUnique(normalizeSubmissionRecord(entry, undefined, stageById));
      }
    }
  }

  if (Array.isArray(challenge.applications)) {
    for (const app of challenge.applications) {
      if (!isRecord(app)) continue;
      const cand = isRecord(app.candidate) ? app.candidate : undefined;
      const fallbackCandidate = {
        name: cand && typeof cand.name === "string" ? cand.name : undefined,
        email: cand && typeof cand.email === "string" ? cand.email : undefined,
      };

      if (Array.isArray(app.submissions)) {
        for (const sub of app.submissions) {
          if (isRecord(sub)) {
            pushUnique(normalizeSubmissionRecord(sub, fallbackCandidate, stageById));
          }
        }
      } else if (isRecord(app.submission)) {
        pushUnique(normalizeSubmissionRecord(app.submission, fallbackCandidate, stageById));
      }
    }
  }

  return { stages, submissions };
}

function hydrateAssessedScores(
  prev: Record<string, Record<string, number>>,
  submissions: SubmissionItem[],
): Record<string, Record<string, number>> {
  const next = { ...prev };
  for (const sub of submissions) {
    if (sub.assessment?.scores && sub.assessment.scores.length > 0) {
      const existingMap: Record<string, number> = {};
      for (const item of sub.assessment.scores) {
        existingMap[item.criterionId] = item.score;
      }
      next[sub.id] = existingMap;
    }
  }
  return next;
}

function getSafeRepositoryHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchInitialContext(): Promise<{
  user: CurrentUser | null;
  challenges: ChallengeSummary[];
}> {
  const [meRes, challengesRes] = await Promise.all([
    apiFetch<unknown>("/api/auth/me").catch(() => null),
    apiFetch<unknown>("/api/challenges"),
  ]);

  return {
    user: extractUser(meRes),
    challenges: extractChallengeList(challengesRes),
  };
}

async function fetchChallengeDetailData(challengeId: string): Promise<{
  stages: StageInfo[];
  submissions: SubmissionItem[];
}> {
  const detailRes = await apiFetch<unknown>(`/api/challenges/${challengeId}`);
  return extractChallengeDetail(detailRes);
}

export default function AssessmentsPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [challenges, setChallenges] = useState<ChallengeSummary[]>([]);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>("");

  const [stages, setStages] = useState<StageInfo[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>("");

  const [scoresBySubmission, setScoresBySubmission] = useState<
    Record<string, Record<string, number>>
  >({});

  const [isLoadingInitial, setIsLoadingInitial] = useState<boolean>(true);
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchInitialContext()
      .then(({ user, challenges: parsedChallenges }) => {
        if (cancelled) return;
        setCurrentUser(user);
        setChallenges(parsedChallenges);

        if (parsedChallenges.length > 0) {
          setSelectedChallengeId(parsedChallenges[0].id);
          setIsLoadingDetail(true);
        } else {
          setSelectedChallengeId("");
          setStages([]);
          setSubmissions([]);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof ApiClientError
            ? error.message
            : "Terjadi kesalahan saat mengambil data.";
        setLoadError(message);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingInitial(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedChallengeId) return;
    let cancelled = false;

    fetchChallengeDetailData(selectedChallengeId)
      .then((parsed) => {
        if (cancelled) return;
        setStages(parsed.stages);
        setSubmissions(parsed.submissions);
        setSubmitError(null);
        setSubmitSuccess(null);

        if (parsed.submissions.length > 0) {
          setSelectedSubmissionId((prev) =>
            prev && parsed.submissions.some((s) => s.id === prev)
              ? prev
              : parsed.submissions[0].id,
          );
        } else {
          setSelectedSubmissionId("");
        }

        setScoresBySubmission((prev) =>
          hydrateAssessedScores(prev, parsed.submissions),
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message =
          error instanceof ApiClientError
            ? error.message
            : "Terjadi kesalahan saat mengambil data.";
        setLoadError(message);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingDetail(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedChallengeId]);

  const activeSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedSubmissionId) ?? null,
    [submissions, selectedSubmissionId],
  );

  const activeStage = useMemo(() => {
    if (activeSubmission?.stageId) {
      return stages.find((s) => s.id === activeSubmission.stageId) ?? stages[0] ?? null;
    }
    return stages[0] ?? null;
  }, [stages, activeSubmission]);

  const criteria = useMemo(() => activeStage?.criteria ?? [], [activeStage]);

  const activeScores = useMemo(
    () => (activeSubmission ? (scoresBySubmission[activeSubmission.id] ?? {}) : {}),
    [activeSubmission, scoresBySubmission],
  );

  const isAlreadyAssessed = activeSubmission?.status === "ASSESSED";

  const previewScore = useMemo(() => {
    if (
      isAlreadyAssessed &&
      activeSubmission?.assessment &&
      activeSubmission.assessment.totalScore !== undefined
    ) {
      return Number(activeSubmission.assessment.totalScore);
    }

    if (criteria.length === 0) return 0;

    const total = criteria.reduce((sum, criterion) => {
      const score = activeScores[criterion.id] ?? 0;
      const maxScore = criterion.maxScore && criterion.maxScore > 0 ? criterion.maxScore : 5;
      return sum + (criterion.weight * score) / maxScore;
    }, 0);

    return Math.round((total + Number.EPSILON) * 100) / 100;
  }, [activeScores, activeSubmission, criteria, isAlreadyAssessed]);

  const allCriteriaSelected = useMemo(() => {
    if (criteria.length === 0) return false;
    return criteria.every((c) => {
      const val = activeScores[c.id];
      return typeof val === "number" && val >= 1 && val <= 5;
    });
  }, [activeScores, criteria]);

  const handleChallengeChange = (nextChallengeId: string) => {
    setSelectedChallengeId(nextChallengeId);
    setIsLoadingDetail(Boolean(nextChallengeId));
    setLoadError(null);
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const handleSelectScore = (criterionId: string, score: number) => {
    if (!activeSubmission || isAlreadyAssessed || isSubmitting) return;
    setSubmitError(null);
    setSubmitSuccess(null);

    setScoresBySubmission((prev) => ({
      ...prev,
      [activeSubmission.id]: {
        ...(prev[activeSubmission.id] ?? {}),
        [criterionId]: score,
      },
    }));
  };

  const handleSelectSubmission = (submissionId: string) => {
    setSelectedSubmissionId(submissionId);
    setSubmitError(null);
    setSubmitSuccess(null);
  };

  const handleSubmitAssessment = async () => {
    if (!activeSubmission || isAlreadyAssessed || isSubmitting) return;

    if (!allCriteriaSelected) {
      setSubmitError("Pilih nilai 1 sampai 5 untuk seluruh kriteria sebelum menyimpan.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const payload = {
        scores: criteria.map((criterion) => ({
          criterionId: criterion.id,
          score: activeScores[criterion.id],
        })),
      };

      const saved = await apiFetch<AssessmentSubmitResponse>(
        `/api/submissions/${activeSubmission.id}/assessments`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      setSubmissions((prev) =>
        prev.map((sub) =>
          sub.id === activeSubmission.id
            ? {
                ...sub,
                status: "ASSESSED",
                assessment: {
                  id: saved.id,
                  totalScore: saved.totalScore,
                  notes: saved.notes,
                  assessedAt: saved.assessedAt,
                  scores: saved.scores,
                },
              }
            : sub,
        ),
      );

      setSubmitSuccess(
        `Penilaian berhasil disimpan dengan skor akhir ${saved.totalScore.toFixed(2)}.`,
      );
    } catch (error: unknown) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : "Penilaian gagal disimpan. Periksa koneksi, lalu coba lagi.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetry = () => {
    setLoadError(null);

    if (challenges.length === 0) {
      setIsLoadingInitial(true);
      fetchInitialContext()
        .then(({ user, challenges: parsedChallenges }) => {
          setCurrentUser(user);
          setChallenges(parsedChallenges);
          if (parsedChallenges.length > 0) {
            setSelectedChallengeId(parsedChallenges[0].id);
            setIsLoadingDetail(true);
          }
        })
        .catch((error: unknown) => {
          const message =
            error instanceof ApiClientError
              ? error.message
              : "Terjadi kesalahan saat mengambil data.";
          setLoadError(message);
        })
        .finally(() => {
          setIsLoadingInitial(false);
        });
    } else if (selectedChallengeId) {
      setIsLoadingDetail(true);
      fetchChallengeDetailData(selectedChallengeId)
        .then((parsed) => {
          setStages(parsed.stages);
          setSubmissions(parsed.submissions);
          if (parsed.submissions.length > 0) {
            setSelectedSubmissionId((prev) =>
              prev && parsed.submissions.some((s) => s.id === prev)
                ? prev
                : parsed.submissions[0].id,
            );
          } else {
            setSelectedSubmissionId("");
          }
          setScoresBySubmission((prev) =>
            hydrateAssessedScores(prev, parsed.submissions),
          );
        })
        .catch((error: unknown) => {
          const message =
            error instanceof ApiClientError
              ? error.message
              : "Terjadi kesalahan saat mengambil data.";
          setLoadError(message);
        })
        .finally(() => {
          setIsLoadingDetail(false);
        });
    }
  };

  const safeRepositoryHref = activeSubmission
    ? getSafeRepositoryHref(activeSubmission.repositoryUrl)
    : null;

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-zinc-900 md:flex">
      <RecruiterSidebar activePath="/recruiter/assessments" userName={currentUser?.name} />

              {/* Header & Dropdown Tantangan */}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">

        <div className="animate-rise flex flex-col gap-4 border-b border-zinc-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-emerald-600 uppercase">
              Ruang kerja recruiter
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Penilaian karya
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
              Nilai karya kandidat yang masuk pada tantanganmu.
            </p>
          </div>

          <div className="w-full sm:w-72">
            <label
              htmlFor="challenge-select"
              className="block text-xs font-medium text-zinc-500 mb-1.5"
            >
              Tantangan
            </label>
            <select
              id="challenge-select"
              value={selectedChallengeId}
              onChange={(e) => handleChallengeChange(e.target.value)}
              disabled={isLoadingInitial || challenges.length === 0}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 shadow-sm transition focus:border-zinc-900 focus:ring-4 focus:ring-zinc-900/5 focus:outline-none disabled:bg-zinc-50 disabled:text-zinc-400"
            >
              {challenges.length === 0 ? (
                <option value="">Belum ada tantangan</option>
              ) : (
                challenges.map((challenge) => (
                  <option key={challenge.id} value={challenge.id}>
                    {challenge.title}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* State: Memuat Data */}
        {(isLoadingInitial || isLoadingDetail) && !loadError && (
          <div className="mt-8 rounded-3xl border border-zinc-200/80 bg-white p-12 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] text-center">
            <div className="inline-block w-6 h-6 border-2 border-zinc-300 border-t-zinc-900 rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium text-zinc-700">Memuat data karya...</p>
          </div>
        )}

        {/* State: Gagal Memuat */}
        {!isLoadingInitial && !isLoadingDetail && loadError && (
          <div className="mt-8 rounded-3xl border border-zinc-200/80 bg-white p-12 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] flex flex-col items-center justify-center text-center">
            <div className="w-9 h-9 rounded-full border border-zinc-300 flex items-center justify-center text-zinc-600 mb-3">
              !
            </div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Karya gagal dimuat
            </h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-sm">
              {loadError || "Terjadi kesalahan saat mengambil data."}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 transition-colors"
            >
              Coba lagi
            </button>
          </div>
        )}

        {/* State: Kosong */}
        {!isLoadingInitial &&
          !isLoadingDetail &&
          !loadError &&
          submissions.length === 0 && (
            <div className="mt-8 rounded-3xl border border-zinc-200/80 bg-white p-12 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] text-center">
              <p className="text-sm font-medium text-zinc-900">
                Belum ada karya masuk
              </p>
              <p className="text-xs text-zinc-500 mt-1">
                Karya yang dikirim kandidat pada tantangan ini akan muncul di sini.
              </p>
            </div>
          )}

        {/* Tampilan Utama: Daftar Karya Masuk + Form Penilaian Rubrik */}
        {!isLoadingInitial &&
          !isLoadingDetail &&
          !loadError &&
          submissions.length > 0 &&
          activeSubmission && (
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Kolom Kiri: Karya Masuk */}
              <section className="lg:sticky lg:top-24 lg:col-span-4">
                <h2 className="text-xs font-medium text-zinc-500 mb-3">
                  Karya masuk
                </h2>
                <div className="space-y-1.5 rounded-3xl border border-zinc-200/80 bg-white p-2 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)]">
                  {submissions.map((item) => {
                    const isSelected = item.id === activeSubmission.id;
                    const assessed = item.status === "ASSESSED";

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectSubmission(item.id)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-left transition-colors ${
                          isSelected
                            ? "bg-zinc-100 text-zinc-900"
                            : "bg-white hover:bg-zinc-50 text-zinc-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {item.candidateName}
                          </p>
                          {item.stageName && (
                            <p className="text-[11px] text-zinc-500 truncate">
                              Tahap {item.stageOrder ?? 1} · {item.stageName}
                            </p>
                          )}
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                            assessed
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                              : "bg-zinc-100 text-zinc-600 border border-zinc-200/70"
                          }`}
                        >
                          {assessed ? "Sudah dinilai" : "Belum dinilai"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Kolom Kanan: Detail Karya & Form Penilaian */}
              <section className="animate-rise min-w-0 rounded-3xl border border-zinc-200/80 bg-white p-5 shadow-[0_20px_60px_-42px_rgba(24,24,27,0.35)] sm:p-8 lg:col-span-8">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-semibold text-zinc-900">
                      {activeSubmission.candidateName}
                    </h2>
                    {activeStage && (
                      <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
                        Tahap {activeStage.order} · {activeStage.name}
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    <p className="text-xs text-zinc-500">Tautan repositori</p>
                    {safeRepositoryHref ? (
                      <a
                        href={safeRepositoryHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-zinc-900 underline underline-offset-4 hover:text-zinc-600 mt-0.5 break-all"
                      >
                        <span>{activeSubmission.repositoryUrl}</span>
                        <svg
                          className="w-3.5 h-3.5 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path
                            d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </a>
                    ) : (
                      <p className="text-sm text-zinc-500 mt-0.5 break-all">
                        {activeSubmission.repositoryUrl || "Tautan repositori tidak valid"}
                      </p>
                    )}
                  </div>

                  <div className="mt-4">
                    <p className="text-xs text-zinc-500">Ringkasan singkat</p>
                    <p className="text-sm text-zinc-700 leading-relaxed mt-1">
                      {activeSubmission.summary}
                    </p>
                  </div>

                  {/* Panel Ringkasan AI & Fallback */}
                  <AiSummaryPanel
                    key={activeSubmission.id}
                    submissionId={activeSubmission.id}
                  />
                </div>

                <hr className="my-6 border-zinc-200" />

                {/* Penilaian Rubrik */}
                <div>
                  <h3 className="text-base font-semibold text-zinc-900">
                    Penilaian rubrik
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Beri nilai 1 sampai 5 untuk setiap kriteria.
                  </p>

                  <div className="mt-4 divide-y divide-zinc-100">
                    {criteria.map((criterion) => {
                      const selectedValue = activeScores[criterion.id];

                      return (
                        <div
                          key={criterion.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-zinc-900">
                              {criterion.name}
                            </p>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              Bobot {criterion.weight}%
                            </p>
                          </div>

                          <div
                            className="inline-flex items-center gap-1.5 bg-zinc-50 p-1 rounded-full border border-zinc-200/80 self-start sm:self-auto"
                            role="group"
                            aria-label={`Nilai untuk ${criterion.name}`}
                          >
                            {[1, 2, 3, 4, 5].map((num) => {
                              const isChosen = selectedValue === num;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  disabled={isAlreadyAssessed || isSubmitting}
                                  onClick={() =>
                                    handleSelectScore(criterion.id, num)
                                  }
                                  className={`w-8 h-8 rounded-full text-xs font-medium transition-colors ${
                                    isChosen
                                      ? "bg-zinc-900 text-white"
                                      : "text-zinc-600 hover:bg-zinc-200/70"
                                  } disabled:cursor-not-allowed`}
                                >
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Box Skor Akhir */}
                  <div className="mt-4 rounded-2xl border border-zinc-200/80 bg-zinc-50 px-5 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-zinc-900">
                        Skor akhir
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Dihitung otomatis dari nilai dan bobot setiap kriteria,
                        skala 0 sampai 100.
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-3xl font-semibold tracking-tight text-zinc-900">
                        {previewScore.toFixed(2)}
                      </span>
                      <span className="text-xs text-zinc-400 ml-1">/100</span>
                    </div>
                  </div>

                  {/* State: Gagal Menyimpan */}
                  {submitError && (
                    <div
                      role="alert"
                      className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center gap-2"
                    >
                      <span className="font-bold">!</span>
                      <span>{submitError}</span>
                    </div>
                  )}

                  {/* Konfirmasi Berhasil Disimpan */}
                  {submitSuccess && (
                    <div
                      role="status"
                      className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700"
                    >
                      {submitSuccess}
                    </div>
                  )}

                  {/* Tombol Simpan Penilaian */}
                  <div className="mt-5 flex justify-end">
                    {isAlreadyAssessed ? (
                      <span className="inline-flex items-center px-4 py-2 rounded-lg bg-zinc-100 text-zinc-600 text-xs font-medium">
                        Penilaian sudah tersimpan
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleSubmitAssessment()}
                        disabled={isSubmitting || !allCriteriaSelected}
                        className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-[0_12px_28px_-14px_rgba(24,24,27,0.8)] transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-400"
                      >
                        {isSubmitting ? "Menyimpan..." : "Simpan penilaian"}
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}