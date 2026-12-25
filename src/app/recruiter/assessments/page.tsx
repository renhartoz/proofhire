"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  Clock,
  ExternalLink,
  LoaderCircle,
  Users,
} from "lucide-react";
import { AiSummaryPanel } from "@/app/recruiter/assessments/_components/ai-summary-panel";
import { AppShell } from "@/components/app-shell";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ApiClientError, apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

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
  minScore?: number;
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
  applicationId: string;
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
  stageId: string;
  stageName: string;
  recruiterId: string;
  totalScore: number;
  passed: boolean;
  outcome: "ADVANCE" | "ACCEPTED" | "REJECTED";
  applicationStatus: "BERJALAN" | "GUGUR" | "DITERIMA";
  nextStage: { id: string; name: string; order: number } | null;
  decisionReason: string;
  qualitativeFeedback: string | null;
  notes: string | null;
  assessedAt: string;
  scores: Array<{
    id: string;
    criterionId: string;
    criterionName: string;
    weight: number;
    maxScore: number;
    score: number;
    weightedContribution: number;
    qualitativeFeedback: string | null;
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
      minScore: typeof c.minScore === "number" ? c.minScore : undefined,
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
  fallbackApplicationId?: string,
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
  const applicationId =
    typeof sub.applicationId === "string" && sub.applicationId.length > 0
      ? sub.applicationId
      : typeof appObj?.id === "string"
        ? appObj.id
        : (fallbackApplicationId ?? "");

  return {
    id: sub.id,
    applicationId,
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

  if (Array.isArray(challenge.applications)) {
    for (const app of challenge.applications) {
      if (!isRecord(app)) continue;
      const cand = isRecord(app.candidate) ? app.candidate : undefined;
      const fallbackCandidate = {
        name: cand && typeof cand.name === "string" ? cand.name : undefined,
        email: cand && typeof cand.email === "string" ? cand.email : undefined,
      };
      const applicationId = typeof app.id === "string" ? app.id : undefined;

      if (Array.isArray(app.submissions)) {
        for (const sub of app.submissions) {
          if (isRecord(sub)) {
            pushUnique(
              normalizeSubmissionRecord(sub, fallbackCandidate, stageById, applicationId),
            );
          }
        }
      } else if (isRecord(app.submission)) {
        pushUnique(
          normalizeSubmissionRecord(app.submission, fallbackCandidate, stageById, applicationId),
        );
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

      const savedScores = saved.scores.map((item) => ({
        criterionId: item.criterionId,
        score: item.score,
      }));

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
                  scores: savedScores,
                },
              }
            : sub,
        ),
      );

      setSubmitSuccess(
        `Penilaian berhasil disimpan dengan skor akhir ${Number(saved.totalScore).toFixed(2)}.`,
      );

      // Ambil ulang detail tantangan agar status tahap, kunci rubrik, dan penilaian
      // ditampilkan dari sumber server yang terbaru.
      if (selectedChallengeId) {
        try {
          const refreshed = await fetchChallengeDetailData(selectedChallengeId);
          setStages(refreshed.stages);
          setSubmissions(refreshed.submissions);
          setScoresBySubmission((prev) =>
            hydrateAssessedScores(prev, refreshed.submissions),
          );
          setSelectedSubmissionId((prev) =>
            prev && refreshed.submissions.some((s) => s.id === prev)
              ? prev
              : (refreshed.submissions[0]?.id ?? ""),
          );
        } catch {
          // Pertahankan state lokal yang sudah diperbarui bila refresh gagal.
        }
      }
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

  const assessedCount = submissions.filter((s) => s.status === "ASSESSED").length;
  const pendingCount = submissions.length - assessedCount;

  const isBusy = (isLoadingInitial || isLoadingDetail) && !loadError;

  return (
    <AppShell role="RECRUITER" userName={currentUser?.name}>
      <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Penilaian karya
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Nilai karya kandidat yang masuk pada tantanganmu.
              </p>
            </div>

            <div className="w-full sm:w-72">
              <Label htmlFor="challenge-select" className="mb-1.5">
                Tantangan
              </Label>
              <select
                id="challenge-select"
                value={selectedChallengeId}
                onChange={(e) => handleChallengeChange(e.target.value)}
                disabled={isLoadingInitial || challenges.length === 0}
                className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-brand-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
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

          {!isLoadingInitial &&
            !isLoadingDetail &&
            !loadError &&
            submissions.length > 0 && (
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex items-start justify-between rounded-2xl border border-border bg-card p-5">
                  <div>
                    <p className="text-sm text-muted-foreground">Total karya</p>
                    <p className="mt-3 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                      {submissions.length}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-brand-muted text-brand">
                    <Users aria-hidden="true" className="size-5" />
                  </div>
                </div>

                <div className="flex items-start justify-between rounded-2xl border border-border bg-card p-5">
                  <div>
                    <p className="text-sm text-muted-foreground">Sudah dinilai</p>
                    <p className="mt-3 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                      {assessedCount}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-success-bg text-success-fg">
                    <CheckCircle2 aria-hidden="true" className="size-5" />
                  </div>
                </div>

                <div className="flex items-start justify-between rounded-2xl border border-border bg-card p-5">
                  <div>
                    <p className="text-sm text-muted-foreground">Belum dinilai</p>
                    <p className="mt-3 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                      {pendingCount}
                    </p>
                  </div>
                  <div className="flex size-10 items-center justify-center rounded-xl bg-warning-bg text-warning-fg">
                    <Clock aria-hidden="true" className="size-5" />
                  </div>
                </div>
              </div>
            )}

          {/* State: Memuat Data */}
          {isBusy && (
            <Card className="mt-8 rounded-2xl" aria-busy="true">
              <CardContent className="space-y-4 py-8">
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  <span>Memuat data karya...</span>
                </div>
                <div className="grid gap-4 lg:grid-cols-12">
                  <div className="space-y-2 lg:col-span-4">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                  <div className="space-y-3 lg:col-span-8">
                    <Skeleton className="h-7 w-1/2" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-28 w-full" />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* State: Gagal Memuat */}
          {!isLoadingInitial && !isLoadingDetail && loadError && (
            <Card className="mt-8 rounded-2xl">
              <CardContent className="flex flex-col items-center justify-center py-10 text-center">
                <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-destructive-bg text-destructive-fg">
                  <CircleAlert aria-hidden="true" className="size-5" />
                </div>
                <h2 className="text-sm font-semibold text-foreground">
                  Karya gagal dimuat
                </h2>
                <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                  {loadError || "Terjadi kesalahan saat mengambil data."}
                </p>
                <Button variant="outline" className="mt-4" onClick={handleRetry}>
                  Coba lagi
                </Button>
              </CardContent>
            </Card>
          )}

          {/* State: Kosong */}
          {!isLoadingInitial &&
            !isLoadingDetail &&
            !loadError &&
            submissions.length === 0 && (
              <Card className="mt-8 rounded-2xl">
                <CardContent className="py-10 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    Belum ada karya masuk
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Karya yang dikirim kandidat pada tantangan ini akan muncul di sini.
                  </p>
                </CardContent>
              </Card>
            )}

          {/* Tampilan Utama: Daftar Karya Masuk + Form Penilaian Rubrik */}
          {!isLoadingInitial &&
            !isLoadingDetail &&
            !loadError &&
            submissions.length > 0 &&
            activeSubmission && (
              <>
                <div className="mt-6 lg:hidden">
                  <Label htmlFor="submission-select" className="mb-1.5">
                    Pilih kiriman karya
                  </Label>
                  <select
                    id="submission-select"
                    value={activeSubmission.id}
                    onChange={(e) => handleSelectSubmission(e.target.value)}
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-brand-border focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:bg-muted"
                  >
                    {submissions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.candidateName}
                        {item.stageName ? ` — Tahap ${item.stageOrder ?? 1} ${item.stageName}` : ""}
                        {item.status === "ASSESSED" ? " (sudah dinilai)" : " (belum dinilai)"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
                  {/* Kolom Kiri: Karya Masuk */}
                  <section className="hidden lg:sticky lg:top-20 lg:col-span-4 lg:block">
                    <h2 className="mb-3 text-base font-semibold text-foreground">
                      Karya masuk
                    </h2>
                    <Card className="rounded-2xl [--card-spacing:--spacing(2)]">
                      <CardContent className="space-y-1">
                        {submissions.map((item) => {
                          const isSelected = item.id === activeSubmission.id;
                          const assessed = item.status === "ASSESSED";

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectSubmission(item.id)}
                              className={cn(
                                "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                                isSelected
                                  ? "border-brand-border bg-brand-muted text-brand"
                                  : "border-transparent text-foreground/80 hover:bg-muted"
                              )}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium">
                                  {item.candidateName}
                                </p>
                                {item.stageName && (
                                  <p className="truncate text-xs text-muted-foreground">
                                    Tahap {item.stageOrder ?? 1} · {item.stageName}
                                  </p>
                                )}
                              </div>
                              <Badge variant={assessed ? "success" : "secondary"} className="shrink-0">
                                {assessed ? "Sudah dinilai" : "Belum dinilai"}
                              </Badge>
                            </button>
                          );
                        })}
                      </CardContent>
                    </Card>
                  </section>

                  {/* Kolom Kanan: Detail Karya & Form Penilaian */}
                  <section className="min-w-0 lg:col-span-8">
                    <Card className="rounded-2xl">
                      <CardContent className="space-y-6">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">
                              {activeSubmission.candidateName}
                            </h2>
                            {activeStage && (
                              <Badge variant="outline">
                                Tahap {activeStage.order} · {activeStage.name}
                              </Badge>
                            )}
                            {activeSubmission.applicationId ? (
                              <Button asChild variant="outline" className="h-10 sm:ml-auto">
                                <Link
                                  href={`/recruiter/applications/${activeSubmission.applicationId}`}
                                >
                                  <ClipboardList aria-hidden="true" className="size-4" />
                                  Ringkasan &amp; Audit Log
                                </Link>
                              </Button>
                            ) : null}
                          </div>

                          <div className="mt-4">
                            <p className="text-xs text-muted-foreground">Tautan repositori</p>
                            {safeRepositoryHref ? (
                              <a
                                href={safeRepositoryHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-start gap-1.5 rounded-sm break-all text-sm text-brand underline underline-offset-4 outline-none hover:text-brand/80 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                              >
                                <span>{activeSubmission.repositoryUrl}</span>
                                <ExternalLink aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                              </a>
                            ) : (
                              <p className="mt-1 break-all text-sm text-muted-foreground">
                                {activeSubmission.repositoryUrl || "Tautan repositori tidak valid"}
                              </p>
                            )}
                          </div>

                          <div className="mt-4">
                            <p className="text-xs text-muted-foreground">Ringkasan singkat</p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground/85">
                              {activeSubmission.summary}
                            </p>
                          </div>

                          {/* Panel Ringkasan AI & Fallback */}
                          <AiSummaryPanel
                            key={activeSubmission.id}
                            submissionId={activeSubmission.id}
                          />
                        </div>

                        <Separator />

                        {/* Penilaian Rubrik */}
                        <div>
                          <h3 className="text-base font-semibold text-foreground">
                            Penilaian rubrik
                          </h3>
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            Beri nilai 1 sampai 5 untuk setiap kriteria.
                          </p>

                          <div className="mt-4 divide-y divide-border">
                            {criteria.map((criterion) => {
                              const selectedValue = activeScores[criterion.id];

                              return (
                                <div
                                  key={criterion.id}
                                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                                >
                                  <div>
                                    <p className="text-sm font-medium text-foreground">
                                      {criterion.name}
                                    </p>
                                    <p className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                                      Bobot {criterion.weight}%
                                      {criterion.minScore !== undefined
                                        ? ` · Min ${criterion.minScore}`
                                        : ""}
                                    </p>
                                  </div>

                                  <ToggleGroup
                                    type="single"
                                    value={
                                      selectedValue !== undefined ? String(selectedValue) : ""
                                    }
                                    onValueChange={(value) => {
                                      if (value) {
                                        handleSelectScore(criterion.id, Number(value));
                                      }
                                    }}
                                    disabled={isAlreadyAssessed || isSubmitting}
                                    aria-label={`Nilai untuk ${criterion.name}`}
                                    className="gap-1 self-start rounded-xl border border-border bg-muted/50 p-1 sm:self-auto"
                                  >
                                    {[1, 2, 3, 4, 5].map((num) => (
                                      <ToggleGroupItem
                                        key={num}
                                        value={String(num)}
                                        aria-label={`Nilai ${num} dari 5 untuk ${criterion.name}`}
                                        className="size-10 rounded-xl p-0 font-mono text-xs tabular-nums"
                                      >
                                        {num}
                                      </ToggleGroupItem>
                                    ))}
                                  </ToggleGroup>
                                </div>
                              );
                            })}
                          </div>

                          {/* Box Skor Akhir */}
                          <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-brand-border bg-brand-muted px-4 py-4">
                            <div>
                              <p className="text-sm font-medium text-foreground">Skor akhir</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                Dihitung otomatis dari nilai dan bobot setiap kriteria, skala
                                0 sampai 100.
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                                {previewScore.toFixed(2)}
                              </span>
                              <span className="ml-1 font-mono text-xs text-muted-foreground">
                                /100
                              </span>
                            </div>
                          </div>

                          {/* State: Gagal Menyimpan */}
                          {submitError && (
                            <Alert variant="destructive" className="mt-4">
                              <CircleAlert aria-hidden="true" />
                              <AlertDescription className="text-destructive-fg">
                                {submitError}
                              </AlertDescription>
                            </Alert>
                          )}

                          {/* Konfirmasi Berhasil Disimpan */}
                          {submitSuccess && (
                            <Alert variant="success" role="status" className="mt-4">
                              <Check aria-hidden="true" />
                              <AlertDescription className="text-success-fg">
                                {submitSuccess}
                              </AlertDescription>
                            </Alert>
                          )}

                          {/* Tombol Simpan Penilaian */}
                          <div className="mt-5 flex justify-end">
                            {isAlreadyAssessed ? (
                              <Badge variant="success" className="h-9 px-3">
                                <Check aria-hidden="true" className="size-4" />
                                Penilaian sudah tersimpan
                              </Badge>
                            ) : (
                              <Button
                                type="button"
                                onClick={() => void handleSubmitAssessment()}
                                disabled={isSubmitting || !allCriteriaSelected}
                                className="h-11 rounded-xl px-5"
                              >
                                {isSubmitting ? (
                                  <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                                ) : null}
                                {isSubmitting ? "Menyimpan..." : "Simpan penilaian"}
                              </Button>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </section>
                </div>
              </>
            )}
        </div>
      </main>
    </AppShell>
  );
}
