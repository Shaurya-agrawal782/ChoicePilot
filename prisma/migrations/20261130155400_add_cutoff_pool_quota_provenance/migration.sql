-- CreateEnum
CREATE TYPE "DomicileQuota" AS ENUM ('MP_DOMICILE', 'ALL_INDIA', 'OUTSIDE_MP', 'INSTITUTE_LEVEL');

-- CreateEnum
CREATE TYPE "SeatPool" AS ENUM ('OPEN', 'FEMALE', 'TFW', 'PWD', 'DEFENCE', 'FREEDOM_FIGHTER', 'OTHER');

-- CreateEnum
CREATE TYPE "RankType" AS ENUM ('CRL', 'CATEGORY', 'MERIT_INDEX');

-- DropIndex
DROP INDEX "Cutoff_programId_year_round_category_key";

-- AlterTable
ALTER TABLE "DataSource" ADD COLUMN     "downloadedAt" TIMESTAMP(3),
ADD COLUMN     "fileSha256" TEXT;

-- AlterTable
ALTER TABLE "Cutoff" ADD COLUMN     "quota" "DomicileQuota" NOT NULL DEFAULT 'MP_DOMICILE',
ADD COLUMN     "rankType" "RankType" NOT NULL DEFAULT 'CRL',
ADD COLUMN     "seatPool" "SeatPool" NOT NULL DEFAULT 'OPEN';

-- CreateIndex
CREATE INDEX "Cutoff_quota_seatPool_idx" ON "Cutoff"("quota", "seatPool");

-- CreateIndex
CREATE UNIQUE INDEX "Cutoff_programId_year_round_category_quota_seatPool_key" ON "Cutoff"("programId", "year", "round", "category", "quota", "seatPool");
