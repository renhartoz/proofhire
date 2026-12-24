import { Prisma } from "@/generated/prisma/client";
import { StageProgressStatus, type ApplicationStatus } from "@/generated/prisma/enums";
import { assertApplicationCandidate } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import * as submissionRepo from "@/repositories/submission.repo";
import { createSubmissionSchema, formatZodErrors } from "@/validators/submission.schema";

/**
 * Bagian 3 — Submission Service
 * Spec: Milestone 1 Technical Document §5 — API #7 (apply) & API #8 (submissions)
 *
 * Seluruh aturan bisnis lamaran & pengiriman karya kandidat.
 * Dilarang mengimpor Request / Response di layer ini.
 */

export interface ApplicationDto {
  id: string;
  challengeId: string;
  status: ApplicationStatus;
  currentStageId: string;
  createdAt: Date;
}

export interface SubmissionDto {
  id: string;
  applicationId: string;
  repositoryUrl: string;
  summary: string;
  submittedAt: Date;
}

const DUPLICATE_APPLICATION_MESSAGE = "Kamu sudah melamar tantangan ini";
const DUPLICATE_SUBMISSION_MESSAGE = "Karya untuk tantangan ini sudah pernah dikirim";

function isUniqueConstraintViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function isForeignKeyConstraintViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003";
}

/**
 * API #7 — Kandidat melamar tantangan.
 * - 404 bila tantangan tidak ditemukan.
 * - 409 bila kandidat sudah pernah melamar tantangan yang sama (cek awal + tangkap P2002).
 */
export async function applyToChallenge(params: {
  challengeId: string;
  candidateId: string;
}): Promise<ApplicationDto> {
  const challenge = await submissionRepo.findChallengeExists(params.challengeId);
  if (!challenge) {
    throw new AppError(404, "NOT_FOUND", "Tantangan tidak ditemukan");
  }

  const existing = await submissionRepo.findApplicationByChallengeAndCandidate(
    params.challengeId,
    params.candidateId,
  );
  if (existing) {
    throw new AppError(409, "CONFLICT", DUPLICATE_APPLICATION_MESSAGE);
  }

  const firstStage = await submissionRepo.findStageByChallengeAndOrder(params.challengeId, 1);
  if (!firstStage) {
    throw new AppError(404, "NOT_FOUND", "Tahap tantangan tidak ditemukan");
  }

  try {
    return await submissionRepo.createApplication({
      challengeId: params.challengeId,
      candidateId: params.candidateId,
      stageId: firstStage.id,
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      throw new AppError(409, "CONFLICT", DUPLICATE_APPLICATION_MESSAGE);
    }
    if (isForeignKeyConstraintViolation(error)) {
      throw new AppError(401, "UNAUTHORIZED", "Sesi tidak valid, silakan login ulang");
    }
    throw error;
  }
}

/**
 * API #8 (M2 Fungsi 4) — Kandidat mengirim karya untuk tahap aktif lamaran miliknya.
 * Urutan wajib:
 * 1. Kepemilikan lamaran via assertApplicationCandidate (404/403)
 * 2. Status lamaran harus BERJALAN (400 INVALID_STATUS_TRANSITION)
 * 3. Validasi body dengan Zod (400 VALIDATION_ERROR + details per field)
 * 4. Jika stageId dikirim dan bukan application.currentStageId -> 400 STAGE_NOT_ACTIVE
 * 5. ApplicationStage untuk (applicationId, currentStageId) harus ada dan BELUM_KIRIM -> 409 CONFLICT
 * 6. Simpan submission + ubah ApplicationStage jadi MENUNGGU_PENILAIAN dalam satu transaksi (+ tangkap P2002)
 */
export async function submitWork(params: {
  applicationId: string;
  candidateId: string;
  rawInput: unknown;
}): Promise<SubmissionDto> {
  const application = await assertApplicationCandidate(
    params.applicationId,
    params.candidateId,
  );

  if (application.status !== "BERJALAN") {
    throw new AppError(
      400,
      "INVALID_STATUS_TRANSITION",
      "Lamaran tidak sedang berjalan sehingga tidak dapat menerima kiriman baru",
    );
  }

  const parsed = createSubmissionSchema.safeParse(params.rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Input pengiriman karya tidak valid",
      formatZodErrors(parsed.error.issues),
    );
  }

  if (
    parsed.data.stageId !== undefined &&
    parsed.data.stageId !== application.currentStageId
  ) {
    throw new AppError(
      400,
      "STAGE_NOT_ACTIVE",
      "Tahap yang dipilih bukan tahap aktif saat ini",
    );
  }

  const applicationStage = await submissionRepo.findApplicationStage(
    application.id,
    application.currentStageId,
  );
  if (!applicationStage || applicationStage.status !== StageProgressStatus.BELUM_KIRIM) {
    throw new AppError(409, "CONFLICT", DUPLICATE_SUBMISSION_MESSAGE);
  }

  try {
    return await submissionRepo.createSubmissionAndMarkSubmitted({
      applicationId: application.id,
      stageId: application.currentStageId,
      repositoryUrl: parsed.data.repositoryUrl,
      summary: parsed.data.summary,
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      throw new AppError(409, "CONFLICT", DUPLICATE_SUBMISSION_MESSAGE);
    }
    throw error;
  }
}
