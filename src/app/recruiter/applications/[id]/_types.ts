export type ClientApplicationStatus = "BERJALAN" | "GUGUR" | "DITERIMA";
export type ClientStageProgressStatus =
  | "BELUM_KIRIM"
  | "MENUNGGU_PENILAIAN"
  | "DINILAI";
export type ClientAuditActorType = "RECRUITER" | "SYSTEM";
export type ClientAuditActionType =
  | "ASSESSMENT"
  | "STAGE_ADVANCE"
  | "FINAL_DECISION"
  | "REACTIVATION";

export interface CriterionScoreSummaryItem {
  criterionId: string;
  criterionName: string;
  weight: number;
  minScore: number;
  maxScore: number;
  score: number;
  belowMinimum: boolean;
  qualitativeFeedback: string | null;
}

export interface StageAssessmentSummary {
  id: string;
  totalScore: number;
  passed: boolean;
  decisionReason: string;
  qualitativeFeedback: string | null;
  notes: string | null;
  assessedAt: string;
  criteriaScores: CriterionScoreSummaryItem[];
}

export interface StageSubmissionSummary {
  id: string;
  repositoryUrl: string;
  summary: string;
  submittedAt: string;
}

export interface StageSummaryItem {
  id: string;
  name: string;
  order: number;
  passThreshold: number;
  isRubricLocked: boolean;
  isCurrentStage: boolean;
  isUnlocked: boolean;
  progressStatus: ClientStageProgressStatus | null;
  submission: StageSubmissionSummary | null;
  assessment: StageAssessmentSummary | null;
}

export interface ClientAuditLogItem {
  id: string;
  applicationId: string;
  actorType: ClientAuditActorType;
  actor: {
    id: string;
    name: string;
    email: string;
    role: "CANDIDATE" | "RECRUITER";
  } | null;
  actionType: ClientAuditActionType;
  fromStatus: ClientApplicationStatus;
  toStatus: ClientApplicationStatus;
  fromStage: {
    id: string;
    name: string;
    order: number;
  } | null;
  toStage: {
    id: string;
    name: string;
    order: number;
  } | null;
  reason: string;
  createdAt: string;
}

export interface ApplicationSummaryData {
  applicationId: string;
  status: ClientApplicationStatus;
  currentStageId: string;
  candidate: {
    id: string;
    name: string;
    email: string;
  };
  challenge: {
    id: string;
    title: string;
    position: string;
  };
  stages: StageSummaryItem[];
  auditLogs: ClientAuditLogItem[];
}

export interface AuditLogsApiResponse {
  applicationId: string;
  applicationStatus: ClientApplicationStatus;
  currentStageId: string;
  logs: ClientAuditLogItem[];
}

export interface ReactivateApiResponse {
  applicationId: string;
  status: ClientApplicationStatus;
  currentStageId: string;
  updatedAt: string;
  auditLog: ClientAuditLogItem;
}