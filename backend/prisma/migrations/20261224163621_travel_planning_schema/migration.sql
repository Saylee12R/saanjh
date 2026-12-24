/*
  Warnings:

  - The values [ARCHITECTURE,CUISINE,LITERATURE,LANGUAGE] on the enum `HeritageCategory` will be removed. If these variants are still used in the database, this will fail.

*/
-- CreateEnum
CREATE TYPE "CostAvailability" AS ENUM ('KNOWN', 'ESTIMATED', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "BudgetTier" AS ENUM ('BUDGET', 'MID', 'COMFORT');

-- AlterEnum
BEGIN;
CREATE TYPE "HeritageCategory_new" AS ENUM ('TEMPLE', 'FORT', 'PALACE', 'MONASTERY', 'MUSEUM', 'MOSQUE', 'CHURCH', 'MONUMENT', 'ART', 'DANCE', 'MUSIC', 'FESTIVAL', 'CRAFT', 'TRADITION');
ALTER TABLE "heritage_items" ALTER COLUMN "category" TYPE "HeritageCategory_new" USING (
  CASE
    WHEN "category"::text = 'ARCHITECTURE' THEN 'MONUMENT'
    ELSE "category"::text
  END
)::"HeritageCategory_new";
ALTER TYPE "HeritageCategory" RENAME TO "HeritageCategory_old";
ALTER TYPE "HeritageCategory_new" RENAME TO "HeritageCategory";
DROP TYPE "HeritageCategory_old";
COMMIT;

-- AlterTable
ALTER TABLE "heritage_items" ADD COLUMN     "avgVisitMins" INTEGER NOT NULL DEFAULT 90,
ADD COLUMN     "bestSeason" TEXT,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "entryFeeForeign" INTEGER,
ADD COLUMN     "entryFeeIndian" INTEGER,
ADD COLUMN     "entryFeeNotes" TEXT,
ADD COLUMN     "entryFeeStatus" "CostAvailability" NOT NULL DEFAULT 'UNAVAILABLE',
ADD COLUMN     "highlights" TEXT[],
ADD COLUMN     "historicalEra" TEXT,
ADD COLUMN     "isUnesco" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "timings" TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "preferredBudgetTier" "BudgetTier" NOT NULL DEFAULT 'MID';

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "code" "HeritageCategory" NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "heritage_item_categories" (
    "heritageItemId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "heritage_item_categories_pkey" PRIMARY KEY ("heritageItemId","categoryId")
);

-- CreateTable
CREATE TABLE "bookmarks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "heritageItemId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trips" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "originCity" TEXT,
    "destinationRegion" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "daysCount" INTEGER NOT NULL,
    "travelersCount" INTEGER NOT NULL DEFAULT 1,
    "budgetCapInr" INTEGER,
    "budgetTier" "BudgetTier" NOT NULL DEFAULT 'MID',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_days" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "title" TEXT,
    "summary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trip_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trip_stops" (
    "id" TEXT NOT NULL,
    "tripDayId" TEXT NOT NULL,
    "heritageItemId" TEXT,
    "customTitle" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "orderIndex" INTEGER NOT NULL,
    "plannedDurationMins" INTEGER NOT NULL DEFAULT 90,
    "travelFromPrevMins" INTEGER,
    "distanceFromPrevKm" DOUBLE PRECISION,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trip_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_estimates" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "transportInr" INTEGER NOT NULL,
    "accommodationInr" INTEGER NOT NULL,
    "foodInr" INTEGER NOT NULL,
    "ticketsInr" INTEGER NOT NULL,
    "localTransitInr" INTEGER NOT NULL,
    "miscInr" INTEGER NOT NULL,
    "totalInr" INTEGER NOT NULL,
    "perPersonInr" INTEGER NOT NULL,
    "utilizationPct" DOUBLE PRECISION,
    "ticketsCostStatus" "CostAvailability" NOT NULL DEFAULT 'ESTIMATED',
    "unknownTicketSitesCount" INTEGER NOT NULL DEFAULT 0,
    "isEstimateOnly" BOOLEAN NOT NULL DEFAULT true,
    "assumptions" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_estimates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "region_cost_profiles" (
    "id" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "city" TEXT,
    "budgetStayNightInr" INTEGER NOT NULL,
    "midStayNightInr" INTEGER NOT NULL,
    "comfortStayNightInr" INTEGER NOT NULL,
    "foodDayBudgetInr" INTEGER NOT NULL,
    "foodDayMidInr" INTEGER NOT NULL,
    "foodDayComfortInr" INTEGER NOT NULL,
    "localTransitDayInr" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "region_cost_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_code_key" ON "categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_displayOrder_idx" ON "categories"("displayOrder");

-- CreateIndex
CREATE INDEX "heritage_item_categories_categoryId_idx" ON "heritage_item_categories"("categoryId");

-- CreateIndex
CREATE INDEX "bookmarks_userId_idx" ON "bookmarks"("userId");

-- CreateIndex
CREATE INDEX "bookmarks_heritageItemId_idx" ON "bookmarks"("heritageItemId");

-- CreateIndex
CREATE UNIQUE INDEX "bookmarks_userId_heritageItemId_key" ON "bookmarks"("userId", "heritageItemId");

-- CreateIndex
CREATE INDEX "trips_userId_idx" ON "trips"("userId");

-- CreateIndex
CREATE INDEX "trip_days_tripId_idx" ON "trip_days"("tripId");

-- CreateIndex
CREATE UNIQUE INDEX "trip_days_tripId_dayNumber_key" ON "trip_days"("tripId", "dayNumber");

-- CreateIndex
CREATE INDEX "trip_stops_tripDayId_orderIndex_idx" ON "trip_stops"("tripDayId", "orderIndex");

-- CreateIndex
CREATE INDEX "trip_stops_heritageItemId_idx" ON "trip_stops"("heritageItemId");

-- CreateIndex
CREATE UNIQUE INDEX "budget_estimates_tripId_key" ON "budget_estimates"("tripId");

-- CreateIndex
CREATE INDEX "region_cost_profiles_state_idx" ON "region_cost_profiles"("state");

-- CreateIndex
CREATE UNIQUE INDEX "region_cost_profiles_state_city_key" ON "region_cost_profiles"("state", "city");

-- CreateIndex
CREATE INDEX "heritage_items_isUnesco_idx" ON "heritage_items"("isUnesco");

-- CreateIndex
CREATE INDEX "heritage_items_latitude_longitude_idx" ON "heritage_items"("latitude", "longitude");

-- AddForeignKey
ALTER TABLE "heritage_item_categories" ADD CONSTRAINT "heritage_item_categories_heritageItemId_fkey" FOREIGN KEY ("heritageItemId") REFERENCES "heritage_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "heritage_item_categories" ADD CONSTRAINT "heritage_item_categories_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_heritageItemId_fkey" FOREIGN KEY ("heritageItemId") REFERENCES "heritage_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_days" ADD CONSTRAINT "trip_days_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_stops" ADD CONSTRAINT "trip_stops_tripDayId_fkey" FOREIGN KEY ("tripDayId") REFERENCES "trip_days"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trip_stops" ADD CONSTRAINT "trip_stops_heritageItemId_fkey" FOREIGN KEY ("heritageItemId") REFERENCES "heritage_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_estimates" ADD CONSTRAINT "budget_estimates_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
