-- Milestone 2 foundation migration:
-- 11 entities, multi-stage application model, rubric lock/thresholds, audit log, AI summary cache.
-- Existing Milestone 1 data is preserved and backfilled into the new model.

-- CreateEnum
CREATE TYPE "StageProgressStatus" AS ENUM ('BELUM_KIRIM', 'MENUNGGU_PENILAIAN', 'DINILAI');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('RECRUITER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AuditActionType" AS ENUM ('ASSESSMENT', 'STAGE_ADVANCE', 'FINAL_DECISION', 'REACTIVATION');

-- AlterEnum (safe data migration from M1 values)
CREATE TYPE "ApplicationStatus_new" AS ENUM ('BERJALAN', 'GUGUR', 'DITERIMA');

ALTER TABLE "applications" ADD COLUMN "status_new" "ApplicationStatus_new";

UPDATE "applications" AS app
SET "status_new" = CASE app."status"::text
  WHEN 'APPLIED' THEN 'BERJALAN'::"ApplicationStatus_new"
  WHEN 'SUBMITTED' THEN 'BERJALAN'::"ApplicationStatus_new"
  WHEN 'ASSESSED' THEN COALESCE(
    (
      SELECT CASE
        WHEN a."total_score" >= 70.00 THEN 'DITERIMA'::"ApplicationStatus_new"
        ELSE 'GUGUR'::"ApplicationStatus_new"
      END
      FROM "assessments" AS a
      INNER JOIN "submissions" AS s ON s."id" = a."submission_id"
      WHERE s."application_id" = app."id"
      ORDER BY a."assessed_at" DESC
      LIMIT 1
    ),
    'GUGUR'::"ApplicationStatus_new"
  )
END;

ALTER TABLE "applications" DROP COLUMN "status";
ALTER TABLE "applications" RENAME COLUMN "status_new" TO "status";
ALTER TABLE "applications" ALTER COLUMN "status" SET DEFAULT 'BERJALAN';
ALTER TABLE "applications" ALTER COLUMN "status" SET NOT NULL;

DROP TYPE "ApplicationStatus";
ALTER TYPE "ApplicationStatus_new" RENAME TO "ApplicationStatus";

-- DropForeignKey (submissions.stage_id becomes RESTRICT)
ALTER TABLE "submissions" DROP CONSTRAINT "submissions_stage_id_fkey";

-- AlterTable: stages
ALTER TABLE "stages"
  ADD COLUMN "is_rubric_locked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "pass_threshold" DECIMAL(5,2) NOT NULL DEFAULT 70.00,
  ALTER COLUMN "name" DROP DEFAULT,
  ALTER COLUMN "order" DROP DEFAULT;

-- AlterTable: criteria
ALTER TABLE "criteria" ADD COLUMN "min_score" INTEGER NOT NULL DEFAULT 1;

-- AlterTable: applications.current_stage_id (add nullable, backfill, then NOT NULL)
ALTER TABLE "applications" ADD COLUMN "current_stage_id" TEXT;

UPDATE "applications" AS app
SET "current_stage_id" = (
  SELECT s."id"
  FROM "stages" AS s
  WHERE s."challenge_id" = app."challenge_id"
  ORDER BY s."order" ASC
  LIMIT 1
);

ALTER TABLE "applications" ALTER COLUMN "current_stage_id" SET NOT NULL;

-- AlterTable: assessment_scores
ALTER TABLE "assessment_scores" ADD COLUMN "qualitative_feedback" TEXT;

-- AlterTable: assessments (add nullable, backfill from M1 scores, then NOT NULL)
ALTER TABLE "assessments"
  ADD COLUMN "qualitative_feedback" TEXT,
  ADD COLUMN "passed" BOOLEAN,
  ADD COLUMN "decision_reason" TEXT;

UPDATE "assessments" AS a
SET "passed" = (
  a."total_score" >= st."pass_threshold"
  AND NOT EXISTS (
    SELECT 1
    FROM "assessment_scores" AS sc
    INNER JOIN "criteria" AS c ON c."id" = sc."criterion_id"
    WHERE sc."assessment_id" = a."id" AND sc."score" < c."min_score"
  )
)
FROM "submissions" AS sub
INNER JOIN "stages" AS st ON st."id" = sub."stage_id"
WHERE sub."id" = a."submission_id";

UPDATE "assessments" AS a
SET "decision_reason" = CASE
  WHEN a."passed" THEN
    'Lulus tahap ' || st."name" || ' (skor ' || a."total_score"::text || ' >= ambang ' || st."pass_threshold"::text || ', seluruh dimensi memenuhi minimum).'
  ELSE
    'Gugur pada tahap ' || st."name" || ' (skor ' || a."total_score"::text || ', ambang ' || st."pass_threshold"::text || ').'
END
FROM "submissions" AS sub
INNER JOIN "stages" AS st ON st."id" = sub."stage_id"
WHERE sub."id" = a."submission_id";

ALTER TABLE "assessments"
  ALTER COLUMN "passed" SET NOT NULL,
  ALTER COLUMN "decision_reason" SET NOT NULL;

-- CreateTable: application_stages
CREATE TABLE "application_stages" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "stage_id" TEXT NOT NULL,
    "status" "StageProgressStatus" NOT NULL DEFAULT 'BELUM_KIRIM',
    "unlocked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "application_stages_pkey" PRIMARY KEY ("id")
);

-- Backfill application_stages for existing M1 applications (one active stage each)
INSERT INTO "application_stages" ("id", "application_id", "stage_id", "status", "unlocked_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  app."id",
  app."current_stage_id",
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM "assessments" AS a
      INNER JOIN "submissions" AS s ON s."id" = a."submission_id"
      WHERE s."application_id" = app."id" AND s."stage_id" = app."current_stage_id"
    ) THEN 'DINILAI'::"StageProgressStatus"
    WHEN EXISTS (
      SELECT 1
      FROM "submissions" AS s
      WHERE s."application_id" = app."id" AND s."stage_id" = app."current_stage_id"
    ) THEN 'MENUNGGU_PENILAIAN'::"StageProgressStatus"
    ELSE 'BELUM_KIRIM'::"StageProgressStatus"
  END,
  app."created_at",
  CURRENT_TIMESTAMP
FROM "applications" AS app;

-- CreateTable: audit_logs
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "actor_id" TEXT,
    "actor_type" "AuditActorType" NOT NULL,
    "action_type" "AuditActionType" NOT NULL,
    "from_status" "ApplicationStatus" NOT NULL,
    "to_status" "ApplicationStatus" NOT NULL,
    "from_stage_id" TEXT,
    "to_stage_id" TEXT,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: ai_summaries
CREATE TABLE "ai_summaries" (
    "id" TEXT NOT NULL,
    "submission_id" TEXT NOT NULL,
    "mentioned_stack" JSONB NOT NULL,
    "claimed_features" JSONB NOT NULL,
    "manual_verification_items" JSONB NOT NULL,
    "source_readme_fetched" BOOLEAN NOT NULL DEFAULT false,
    "model_used" TEXT,
    "generated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "application_stages_stage_id_idx" ON "application_stages"("stage_id");

-- CreateIndex
CREATE UNIQUE INDEX "application_stages_application_id_stage_id_key" ON "application_stages"("application_id", "stage_id");

-- CreateIndex
CREATE INDEX "audit_logs_application_id_created_at_idx" ON "audit_logs"("application_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ai_summaries_submission_id_key" ON "ai_summaries"("submission_id");

-- CreateIndex
CREATE INDEX "applications_current_stage_id_idx" ON "applications"("current_stage_id");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_current_stage_id_fkey" FOREIGN KEY ("current_stage_id") REFERENCES "stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_stages" ADD CONSTRAINT "application_stages_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_stages" ADD CONSTRAINT "application_stages_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_from_stage_id_fkey" FOREIGN KEY ("from_stage_id") REFERENCES "stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_to_stage_id_fkey" FOREIGN KEY ("to_stage_id") REFERENCES "stages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_summaries" ADD CONSTRAINT "ai_summaries_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
