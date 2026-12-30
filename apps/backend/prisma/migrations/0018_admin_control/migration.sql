ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "featured_order" INTEGER;
CREATE INDEX IF NOT EXISTS "properties_status_featured_order_idx" ON "properties"("status", "featured_order");

ALTER TABLE "content_banners" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ;
ALTER TABLE "faq_entries" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ;
