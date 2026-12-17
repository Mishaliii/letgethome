-- AlterTable
ALTER TABLE "owner_profiles" ADD COLUMN "rejection_reason" TEXT;

-- AlterTable
ALTER TABLE "properties" ADD COLUMN "rejection_reason" TEXT,
ADD COLUMN "checkin_time" TEXT,
ADD COLUMN "checkout_time" TEXT;

-- AlterTable
ALTER TABLE "property_photos" ADD COLUMN "is_cover" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "room_photos" ADD COLUMN "is_cover" BOOLEAN NOT NULL DEFAULT false;
