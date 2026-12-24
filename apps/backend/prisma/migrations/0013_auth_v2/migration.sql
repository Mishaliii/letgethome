-- CreateEnum
CREATE TYPE "OtpPurpose" AS ENUM ('LOGIN', 'SIGNUP', 'PASSWORD_RESET');

-- AlterTable
ALTER TABLE "users"
  ADD COLUMN "password_changed_at" TIMESTAMPTZ,
  ADD COLUMN "email_verified_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "otp_codes"
  ADD COLUMN "purpose" "OtpPurpose" NOT NULL DEFAULT 'LOGIN';

-- CreateTable
CREATE TABLE "pending_signups" (
  "email" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "password_hash" TEXT NOT NULL,
  "role" "UserRole" NOT NULL DEFAULT 'GUEST',
  "business_name" TEXT,
  "referral_code" TEXT,
  "expires_at" TIMESTAMPTZ NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,

  CONSTRAINT "pending_signups_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "login_attempts" (
  "id" UUID NOT NULL,
  "scope_key" TEXT NOT NULL,
  "failed_count" INTEGER NOT NULL DEFAULT 0,
  "locked_until" TIMESTAMPTZ,
  "window_start" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL,

  CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "login_attempts_locked_until_idx" ON "login_attempts"("locked_until");

-- CreateIndex
CREATE UNIQUE INDEX "login_attempts_scope_key_key" ON "login_attempts"("scope_key");
