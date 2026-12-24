import {
  ApplicationStatus,
  type AuditActionType,
  type AuditActorType,
  type UserRole,
} from "@/generated/prisma/enums";
import { assertApplicationRecruiter } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import {
  findAuditLogsByApplicationId,
  reactivateApplicationWithAudit,
  type AuditLogWithRelations,
} from "@/repositories/audit-log.repo";
import type { ReactivateApplicationInput } from "@/validators/assessment.schema";

export interface AuditLogActorDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuditLogStageDto {
  id: string;
  name: string;
  order: number;
}

export interface AuditLogItemDto {
  id: string;
  applicationId: string;
  actorType: AuditActorType;
  actor: AuditLogActorDto | null;
  actionType: AuditActionType;
  fromStatus: ApplicationStatus;
  toStatus: ApplicationStatus;
  fromStage: AuditLogStageDto | null;
  toStage: AuditLogStageDto | null;
  reason: string;
  createdAt: string;
}

export interface ApplicationAuditLogsResult {
  applicationId: string;
  applicationStatus: ApplicationStatus;
  currentStageId: string;
  logs: AuditLogItemDto[];
}

export interface ReactivateApplicationResult {
  applicationId: string;
  status: ApplicationStatus;
  currentStageId: string;
  updatedAt: string;
  auditLog: AuditLogItemDto;
}

export function formatAuditLogItem(log: AuditLogWithRelations): AuditLogItemDto {
  return {
    id: log.id,
    applicationId: log.applicationId,
    actorType: log.actorType,
    actor: log.actor,
    actionType: log.actionType,
    fromStatus: log.fromStatus,
    toStatus: log.toStatus,
    fromStage: log.fromStage,
    toStage: log.toStage,
    reason: log.reason,
    createdAt: log.createdAt.toISOString(),
  };
}

export async function getApplicationAuditLogs(
  applicationId: string,
  recruiterId: string,
): Promise<ApplicationAuditLogsResult> {
  const application = await assertApplicationRecruiter(
    applicationId,
    recruiterId,
  );
  const logs = await findAuditLogsByApplicationId(applicationId);

  return {
    applicationId: application.id,
    applicationStatus: application.status,
    currentStageId: application.currentStageId,
    logs: logs.map(formatAuditLogItem),
  };
}

export async function reactivateApplication(
  applicationId: string,
  recruiterId: string,
  input: ReactivateApplicationInput,
): Promise<ReactivateApplicationResult> {
  const application = await assertApplicationRecruiter(
    applicationId,
    recruiterId,
  );

  if (application.status !== ApplicationStatus.GUGUR) {
    throw new AppError(
      400,
      "INVALID_STATUS_TRANSITION",
      "Hanya lamaran berstatus GUGUR yang dapat diaktifkan kembali",
    );
  }

  const result = await reactivateApplicationWithAudit({
    applicationId: application.id,
    currentStageId: application.currentStageId,
    recruiterId,
    reason: input.reason,
  });

  if (!result) {
    throw new AppError(
      400,
      "INVALID_STATUS_TRANSITION",
      "Lamaran tidak lagi berstatus GUGUR sehingga tidak dapat diaktifkan kembali",
    );
  }

  return {
    applicationId: result.application.id,
    status: result.application.status,
    currentStageId: result.application.currentStageId,
    updatedAt: result.application.updatedAt.toISOString(),
    auditLog: formatAuditLogItem(result.auditLog),
  };
}