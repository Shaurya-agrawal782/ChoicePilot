import { afterAll, test } from "vitest";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import {
  consumePasswordResetOtp,
  issueEmailOtp,
  verifyEmailOtpCode,
} from "@/lib/email-otp";
import { createPrismaEmailOtpStore } from "@/lib/email-otp-store";
import { resolveGoogleUser } from "@/lib/auth-helpers";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL must be set when running tests/db/*.test.ts."
  );
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

afterAll(async () => {
  await prisma.$disconnect();
  await pool.end();
});

test("Email OTP verifies a password user in PostgreSQL and unlocks Google OAuth linking", async () => {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const email = `otp-link-${uniqueSuffix}@example.com`;
  const googleId = `google-otp-${uniqueSuffix}`;
  const signingSecret = "integration-test-secret-32-chars-minimum";

  const user = await prisma.user.create({
    data: {
      name: "OTP Integration User",
      email,
      passwordHash: "$2a$10$integration.test.placeholder.hash",
    },
  });

  try {
    // 1. Before OTP verification, Google auto-link is blocked
    const blocked = await resolveGoogleUser(prisma.user, {
      googleId,
      email,
      emailVerified: true,
    });
    assert.deepEqual(blocked, { ok: false, errorCode: "OAuthAccountNotLinked" });

    // 2. Issue OTP and verify it against PostgreSQL
    const otpStore = createPrismaEmailOtpStore(prisma);
    const issued = await issueEmailOtp(otpStore, email, {
      secret: signingSecret,
      enforceCooldown: false,
    });
    assert.equal(issued.ok, true);
    if (!issued.ok) return;

    const verified = await verifyEmailOtpCode(otpStore, email, issued.code, {
      secret: signingSecret,
    });
    assert.deepEqual(verified, { ok: true });

    const remainingToken = await prisma.emailOtpToken.findUnique({
      where: { email_purpose: { email, purpose: "VERIFY_EMAIL" } },
    });
    assert.equal(remainingToken, null);

    // 3. After OTP verification, Google links smoothly to the same user ID
    const linked = await resolveGoogleUser(prisma.user, {
      googleId,
      email,
      emailVerified: true,
    });
    assert.equal(linked.ok, true);
    if (linked.ok) {
      assert.equal(linked.user.id, user.id);
      assert.equal(linked.user.googleId, googleId);
    }
  } finally {
    await prisma.emailOtpToken.deleteMany({ where: { email } });
    await prisma.user.delete({ where: { id: user.id } });
  }
});

test("Password reset OTP updates password hash, verifies email, and clears pending OTPs in PostgreSQL", async () => {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const email = `reset-pw-${uniqueSuffix}@example.com`;
  const signingSecret = "integration-test-secret-32-chars-minimum";
  const oldHash = "$2a$10$old.placeholder.hash";
  const newHash = "$2a$10$new.placeholder.hash";

  await prisma.user.create({
    data: {
      name: "Reset Test User",
      email,
      passwordHash: oldHash,
    },
  });

  try {
    const otpStore = createPrismaEmailOtpStore(prisma);
    const verifyIssued = await issueEmailOtp(otpStore, email, {
      secret: signingSecret,
      enforceCooldown: false,
      purpose: "VERIFY_EMAIL",
    });
    const resetIssued = await issueEmailOtp(otpStore, email, {
      secret: signingSecret,
      enforceCooldown: false,
      purpose: "RESET_PASSWORD",
    });
    assert.equal(verifyIssued.ok && resetIssued.ok, true);
    if (!verifyIssued.ok || !resetIssued.ok) return;

    const resetRes = await consumePasswordResetOtp(
      otpStore,
      email,
      resetIssued.code,
      newHash,
      { secret: signingSecret }
    );
    assert.deepEqual(resetRes, { ok: true });

    const updatedUser = await prisma.user.findUnique({ where: { email } });
    assert.equal(updatedUser?.passwordHash, newHash);
    assert.ok(updatedUser?.emailVerified instanceof Date);

    const remaining = await prisma.emailOtpToken.findMany({ where: { email } });
    assert.equal(remaining.length, 0);
  } finally {
    await prisma.emailOtpToken.deleteMany({ where: { email } });
    await prisma.user.delete({ where: { email } });
  }
});
