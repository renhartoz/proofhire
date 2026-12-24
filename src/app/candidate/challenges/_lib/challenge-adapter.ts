import { apiFetch } from "@/lib/api-client";

/**
 * Adapter tunggal untuk seluruh pembacaan & mutasi data halaman kandidat.
 *
 * Terintegrasi dengan kontrak API Milestone 2:
 * - GET /api/challenges -> { challenges: [...] }
 * - GET /api/challenges/[id] -> { challenge: { ... } }
 * - POST /api/challenges/[id]/apply -> { id, challengeId, status, currentStageId, createdAt }
 * - POST /api/applications/[id]/submissions -> { id, applicationId, repositoryUrl, summary, submittedAt }
 * - GET /api/applications/[id]/progress -> ProgressViewResult
 */

export const USE_MOCK = false;

export type CandidateApplicationStatus = "BERJALAN" | "GUGUR" | "DITERIMA";
export type StageProgressStatusValue = "BELUM_KIRIM" | "MENUNGGU_PENILAIAN" | "DINILAI";
export type ProgressStageLabel = "SELESAI" | "AKTIF" | "TERKUNCI";
export type StageAssessmentResult = "LOLOS" | "TIDAK_LOLOS";
export type FeedbackLevel =
  | "Sangat baik"
  | "Baik"
  | "Cukup"
  | "Kurang"
  | "Sangat kurang";

export interface CandidateChallengeListItem {
  id: string;
  title: string;
  position: string;
  applicationStatus: CandidateApplicationStatus | null;
}

export interface CandidateStageItem {
  id: string;
  name: string;
  instructions: string;
  order: number;
}

export interface CandidateSubmissionSummary {
  id: string;
  stageId: string;
  repositoryUrl: string;
  summary: string;
  submittedAt: string;
}

export interface CandidateMyApplication {
  id: string;
  status: CandidateApplicationStatus;
  submission: CandidateSubmissionSummary | null;
}

export interface CandidateChallengeDetail {
  id: string;
  title: string;
  position: string;
  description: string;
  instructions: string;
  stages: CandidateStageItem[];
  myApplication: CandidateMyApplication | null;
}

export interface ProgressFeedbackItem {
  dimension: string;
  level: FeedbackLevel;
}

export interface ProgressStageItem {
  id: string;
  order: number;
  name: string;
  label: ProgressStageLabel;
  progress: StageProgressStatusValue | null;
  result: StageAssessmentResult | null;
  submittedAt: string | null;
  notContinued: boolean;
  feedback: ProgressFeedbackItem[] | null;
}

export interface CandidateProgressData {
  application: {
    id: string;
    status: CandidateApplicationStatus;
  };
  position: {
    current: number;
    total: number;
  };
  activeStage: {
    id: string;
    order: number;
    name: string;
    instructions: string;
    canSubmit: boolean;
  };
  stages: ProgressStageItem[];
}

export interface ApplyChallengeResult {
  id: string;
  challengeId: string;
  status: CandidateApplicationStatus;
  currentStageId?: string;
  createdAt: string;
}

export interface SubmitWorkPayload {
  repositoryUrl: string;
  summary: string;
  stageId?: string;
}

export interface SubmitWorkResult {
  id: string;
  applicationId: string;
  repositoryUrl: string;
  summary: string;
  submittedAt: string;
}

interface RawChallengeRecruiter {
  id: string;
  name: string;
}

interface RawListMyApplication {
  id: string;
  status: CandidateApplicationStatus;
  createdAt: string;
  updatedAt: string;
}

interface RawChallengeListEntry {
  id: string;
  title: string;
  position: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  recruiter: RawChallengeRecruiter;
  stages: CandidateStageItem[];
  myApplication: RawListMyApplication | null;
}

interface RawChallengeListData {
  challenges: RawChallengeListEntry[];
}

interface RawDetailMyApplication extends RawListMyApplication {
  submissions: CandidateSubmissionSummary[];
}

interface RawChallengeDetailEntry extends Omit<RawChallengeListEntry, "myApplication"> {
  myApplication: RawDetailMyApplication | null;
}

interface RawChallengeDetailData {
  challenge: RawChallengeDetailEntry;
}

export async function fetchCandidateChallenges(): Promise<CandidateChallengeListItem[]> {
  const data = await apiFetch<RawChallengeListData>("/api/challenges");

  return data.challenges.map((challenge) => ({
    id: challenge.id,
    title: challenge.title,
    position: challenge.position,
    applicationStatus: challenge.myApplication?.status ?? null,
  }));
}

export async function fetchCandidateChallengeDetail(
  challengeId: string,
): Promise<CandidateChallengeDetail> {
  const data = await apiFetch<RawChallengeDetailData>(
    `/api/challenges/${encodeURIComponent(challengeId)}`,
  );

  const { challenge } = data;
  const stageOne = challenge.stages.find((stage) => stage.order === 1);
  const latestSubmission = challenge.myApplication?.submissions[0] ?? null;

  return {
    id: challenge.id,
    title: challenge.title,
    position: challenge.position,
    description: challenge.description,
    instructions: stageOne?.instructions ?? "",
    stages: challenge.stages,
    myApplication: challenge.myApplication
      ? {
          id: challenge.myApplication.id,
          status: challenge.myApplication.status,
          submission: latestSubmission,
        }
      : null,
  };
}

export async function fetchProgress(applicationId: string): Promise<CandidateProgressData> {
  return apiFetch<CandidateProgressData>(
    `/api/applications/${encodeURIComponent(applicationId)}/progress`,
  );
}

export async function applyToChallengeRequest(
  challengeId: string,
): Promise<ApplyChallengeResult> {
  return apiFetch<ApplyChallengeResult>(
    `/api/challenges/${encodeURIComponent(challengeId)}/apply`,
    { method: "POST" },
  );
}

export async function submitApplicationWorkRequest(
  applicationId: string,
  payload: SubmitWorkPayload,
): Promise<SubmitWorkResult> {
  return apiFetch<SubmitWorkResult>(
    `/api/applications/${encodeURIComponent(applicationId)}/submissions`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}
