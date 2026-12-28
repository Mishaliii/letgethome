CREATE TABLE IF NOT EXISTS "rate_limit_hits" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "bucket" TEXT NOT NULL,
  "scope_key" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "rate_limit_hits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "rate_limit_hits_bucket_scope_key_created_at_idx"
  ON "rate_limit_hits"("bucket", "scope_key", "created_at");
