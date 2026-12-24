-- AlterTable
ALTER TABLE "properties"
  ADD COLUMN "google_place_id" TEXT,
  ADD COLUMN "google_place_id_confirmed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "reviews"
  ADD COLUMN "hidden_reason" TEXT;
