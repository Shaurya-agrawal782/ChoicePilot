-- AlterTable
ALTER TABLE "SavedRoute" ADD COLUMN "orderIndex" INTEGER NOT NULL DEFAULT 0;

-- Backfill sequential orderIndex per user preserving existing saved order
WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY "createdAt" ASC) - 1 AS rn
  FROM "SavedRoute"
)
UPDATE "SavedRoute" s
SET "orderIndex" = r.rn
FROM ranked r
WHERE s."id" = r."id";

-- CreateIndex
CREATE INDEX "SavedRoute_userId_orderIndex_idx" ON "SavedRoute"("userId", "orderIndex");
