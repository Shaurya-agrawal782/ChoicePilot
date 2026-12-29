-- CreateEnum
CREATE TYPE "EmailOtpPurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

-- DropIndex
DROP INDEX "EmailOtpToken_email_key";

-- AlterTable
ALTER TABLE "EmailOtpToken"
ADD COLUMN "purpose" "EmailOtpPurpose" NOT NULL DEFAULT 'VERIFY_EMAIL';

-- CreateIndex
CREATE UNIQUE INDEX "EmailOtpToken_email_purpose_key" ON "EmailOtpToken"("email", "purpose");
