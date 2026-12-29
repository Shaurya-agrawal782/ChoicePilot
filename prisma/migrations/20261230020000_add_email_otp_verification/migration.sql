-- CreateTable
CREATE TABLE "EmailOtpToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailOtpToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailOtpToken_email_key" ON "EmailOtpToken"("email");

-- CreateIndex
CREATE INDEX "EmailOtpToken_expiresAt_idx" ON "EmailOtpToken"("expiresAt");
