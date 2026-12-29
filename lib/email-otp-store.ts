import type { PrismaClient } from "@prisma/client";
import type { EmailOtpStore, OtpPurpose } from "@/lib/email-otp";

/** Creates a PostgreSQL-backed EmailOtpStore bound to the provided Prisma client. */
export function createPrismaEmailOtpStore(prisma: PrismaClient): EmailOtpStore {
  return {
    findByEmail(email, purpose: OtpPurpose = "VERIFY_EMAIL") {
      return prisma.emailOtpToken.findUnique({
        where: { email_purpose: { email, purpose } },
      });
    },
    upsertToken({
      email,
      purpose = "VERIFY_EMAIL",
      codeHash,
      expiresAt,
      createdAt,
    }) {
      return prisma.emailOtpToken.upsert({
        where: { email_purpose: { email, purpose } },
        create: { email, purpose, codeHash, attempts: 0, expiresAt, createdAt },
        update: { codeHash, attempts: 0, expiresAt, createdAt },
      });
    },
    async incrementAttempts(email, purpose: OtpPurpose = "VERIFY_EMAIL") {
      const updated = await prisma.emailOtpToken.update({
        where: { email_purpose: { email, purpose } },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
      return updated.attempts;
    },
    async deleteByEmail(email, purpose: OtpPurpose = "VERIFY_EMAIL") {
      await prisma.emailOtpToken.deleteMany({ where: { email, purpose } });
    },
    async markEmailVerifiedAndDeleteOtp(email, verifiedAt) {
      await prisma.$transaction([
        prisma.user.update({
          where: { email },
          data: { emailVerified: verifiedAt },
        }),
        prisma.emailOtpToken.deleteMany({
          where: { email, purpose: "VERIFY_EMAIL" },
        }),
      ]);
    },
    async resetPasswordAndClearOtps(email, passwordHash, verifiedAt) {
      await prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({
          where: { email },
          select: { emailVerified: true },
        });
        if (!existing) return;
        await tx.user.update({
          where: { email },
          data: {
            passwordHash,
            emailVerified: existing.emailVerified ?? verifiedAt,
          },
        });
        await tx.emailOtpToken.deleteMany({ where: { email } });
      });
    },
  };
}
