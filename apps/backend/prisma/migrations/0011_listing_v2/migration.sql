-- AlterTable properties
ALTER TABLE "properties"
ADD COLUMN "star_class" SMALLINT,
ADD COLUMN "star_class_confirmed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "bedrooms" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "bathrooms" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "area_sqft" INTEGER NOT NULL DEFAULT 450,
ADD COLUMN "year_opened" INTEGER,
ADD COLUMN "total_rooms" INTEGER,
ADD COLUMN "about" TEXT,
ADD COLUMN "highlights" JSONB,
ADD COLUMN "languages_spoken" TEXT[] DEFAULT ARRAY['English', 'Malayalam']::TEXT[],
ADD COLUMN "breakfast_price_paise" INTEGER,
ADD COLUMN "wifi_fee_paise" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "announcements" TEXT,
ADD COLUMN "policy_notes" TEXT;

-- AlterTable amenities
ALTER TABLE "amenities"
ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Services and conveniences',
ADD COLUMN "sort_order" INTEGER NOT NULL DEFAULT 0;

-- AlterTable rooms
ALTER TABLE "rooms"
ADD COLUMN "size_sqm" INTEGER,
ADD COLUMN "view_tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "has_kitchen" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "has_balcony" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "bathroom_count" INTEGER NOT NULL DEFAULT 1;

-- AlterTable reviews
ALTER TABLE "reviews"
ADD COLUMN "title" TEXT,
ADD COLUMN "guest_type" TEXT,
ADD COLUMN "cleanliness" SMALLINT,
ADD COLUMN "location" SMALLINT,
ADD COLUMN "value" SMALLINT,
ADD COLUMN "facilities" SMALLINT,
ADD COLUMN "service" SMALLINT;

-- CreateTable room_amenities
CREATE TABLE "room_amenities" (
  "room_id" UUID NOT NULL,
  "amenity_id" UUID NOT NULL,
  CONSTRAINT "room_amenities_pkey" PRIMARY KEY ("room_id", "amenity_id")
);

-- CreateTable nearby_places
CREATE TABLE "nearby_places" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "property_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "distance_km" DOUBLE PRECISION NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "nearby_places_pkey" PRIMARY KEY ("id")
);

-- CreateTable property_faqs
CREATE TABLE "property_faqs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "property_id" UUID NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "property_faqs_pkey" PRIMARY KEY ("id")
);

-- Indexes & ForeignKeys
CREATE INDEX "nearby_places_property_id_sort_order_idx" ON "nearby_places"("property_id", "sort_order");
CREATE INDEX "property_faqs_property_id_sort_order_idx" ON "property_faqs"("property_id", "sort_order");

ALTER TABLE "room_amenities" ADD CONSTRAINT "room_amenities_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "room_amenities" ADD CONSTRAINT "room_amenities_amenity_id_fkey" FOREIGN KEY ("amenity_id") REFERENCES "amenities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "nearby_places" ADD CONSTRAINT "nearby_places_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "property_faqs" ADD CONSTRAINT "property_faqs_property_id_fkey" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE CASCADE;
