-- Banner promosi & broadcast in-app untuk aplikasi mobile.

ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'CREATE_BANNER';
ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'UPDATE_BANNER';
ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'DELETE_BANNER';
ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'SEND_BROADCAST';
ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'DELETE_BROADCAST';

CREATE TABLE "Banner" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "badge" TEXT,
    "imageUrl" TEXT,
    "linkUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Banner_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Banner_isActive_sortOrder_idx" ON "Banner"("isActive", "sortOrder");

CREATE TABLE "Broadcast" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "imageUrl" TEXT,
    "linkUrl" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'ALL',
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Broadcast_isPublished_publishedAt_idx" ON "Broadcast"("isPublished", "publishedAt");
