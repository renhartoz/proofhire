import type { Prisma } from "@/generated/prisma/client";
import {
  ApplicationStatus,
  AuditActionType,
  AuditActorType,
} from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

export const auditLogInclude = {
  actor: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
  fromStage: {
    select: {
      id: true,
      name: true,
      order: true,
    },
  },
  toStage: {
    select: {
      id: true,
      name: true,
      order: true,
    },
  },
} satisfies Prisma.AuditLogInclude;

export type AuditLogWithRelations = Prisma.AuditLogGetPayload<{
  include: typeof auditLogInclude;
}>;

export interface CreateAuditLogInput {
  applicationId: string;
  actorId: string | null;
  actorType: AuditActorType;
  actionType: AuditActionType;
  fromStatus: ApplicationStatus;
  toStatus: ApplicationStatus;
  fromStageId?: string | null;
  toStageId?: string | null;
  reason: string;
  createdAt?: Date;
}

export async function createAuditLog(
  input: CreateAuditLogInput,
  tx: Prisma.TransactionClient = prisma,
): Promise<AuditLogWithRelations> {
  return tx.auditLog.create({
    data: {
      applicationId: input.applicationId,
      actorId: input.actorId,
      actorType: input.actorType,
      actionType: input.actionType,
      fromStatus: input.fromStatus,
      toStatus: input.toStatus,
      fromStageId: input.fromStageId ?? null,
      toStageId: input.toStageId ?? null,
      reason: input.reason,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    },
    include: auditLogInclude,
  });
}

export async function findAuditLogsByApplicationId(
  applicationId: string,
): Promise<AuditLogWithRelations[]> {
  return prisma.auditLog.findMany({
    where: { applicationId },
    include: auditLogInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
}

export interface ReactivateApplicationRecordInput {
  applicationId: string;
  currentStageId: string;
  recruiterId: string;
  reason: string;
}

export async function reactivateApplicationWithAudit(
  input: ReactivateApplicationRecordInput,
) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.application.updateMany({
      where: {
        id: input.applicationId,
        status: ApplicationStatus.GUGUR,
      },
      data: {
        status: ApplicationStatus.BERJALAN,
      },
    });

    if (updated.count === 0) {
      return null;
    }

    const application = await tx.application.findUniqueOrThrow({
      where: { id: input.applicationId },
      select: {
        id: true,
        status: true,
        currentStageId: true,
        updatedAt: true,
      },
    });

    const auditLog = await createAuditLog(
      {
        applicationId: input.applicationId,
        actorId: input.recruiterId,
        actorType: AuditActorType.RECRUITER,
        actionType: AuditActionType.REACTIVATION,
        fromStatus: ApplicationStatus.GUGUR,
        toStatus: ApplicationStatus.BERJALAN,
        fromStageId: input.currentStageId,
        toStageId: input.currentStageId,
        reason: input.reason,
      },
      tx,
    );

    return { application, auditLog };
  });
}