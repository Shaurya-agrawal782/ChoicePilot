-- AlterTable
ALTER TABLE "User"
ALTER COLUMN "passwordHash" DROP NOT NULL,
ADD COLUMN "emailVerified" TIMESTAMP(3),
ADD COLUMN "googleId" TEXT,
ADD COLUMN "image" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
