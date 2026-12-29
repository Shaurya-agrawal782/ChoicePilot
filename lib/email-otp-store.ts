import type { PrismaClient } from "@prisma/client";
import type { EmailOtpStore } from "@/lib/email-otp";

/** Creates a PostgreSQL-backed EmailOtpStore bound to the provided Prisma client. */
export function createPrismaEmailOtpStore(prisma: PrismaClient): EmailOtpStore {
  return {
    findByEmail(email) {
      return prisma.emailOtpToken.findUnique({ where: { email } });
    },
    upsertToken({ email, codeHash, expiresAt, createdAt }) {
      return prisma.emailOtpToken.upsert({
        where: { email },
        create: { email, codeHash, attempts: 0, expiresAt, createdAt },
        update: { codeHash, attempts: 0, expiresAt, createdAt },
      });
    },
    async incrementAttempts(email) {
      const updated = await prisma.emailOtpToken.update({
        where: { email },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
      return updated.attempts;
    },
    async deleteByEmail(email) {
      await prisma.emailOtpToken.deleteMany({ where: { email } });
    },
    async markEmailVerifiedAndDeleteOtp(email, verifiedAt) {
      await prisma.$transaction([
        prisma.user.update({
          where: { email },
          data: { emailVerified: verifiedAt },
        }),
        prisma.emailOtpToken.deleteMany({ where: { email } }),
      ]);
    },
  };
}
