ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_demo" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "otp_codes" ADD COLUMN IF NOT EXISTS "client_request_id" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "otp_codes_email_purpose_client_request_id_key"
  ON "otp_codes"("email", "purpose", "client_request_id");
