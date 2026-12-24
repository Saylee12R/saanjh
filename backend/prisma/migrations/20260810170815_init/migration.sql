-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'CONTRIBUTOR', 'MODERATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "HeritageCategory" AS ENUM ('ARCHITECTURE', 'ART', 'MUSIC', 'DANCE', 'CUISINE', 'FESTIVAL', 'CRAFT', 'LITERATURE', 'LANGUAGE', 'TRADITION');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "heritage_items" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "HeritageCategory" NOT NULL,
    "region" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "tags" TEXT[],
    "imageUrls" TEXT[],
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "heritage_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "heritage_items_slug_key" ON "heritage_items"("slug");

-- CreateIndex
CREATE INDEX "heritage_items_category_idx" ON "heritage_items"("category");

-- CreateIndex
CREATE INDEX "heritage_items_state_idx" ON "heritage_items"("state");

-- CreateIndex
CREATE INDEX "heritage_items_status_idx" ON "heritage_items"("status");

-- CreateIndex
CREATE INDEX "heritage_items_slug_idx" ON "heritage_items"("slug");
