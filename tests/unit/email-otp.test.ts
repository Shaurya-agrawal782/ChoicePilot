import { describe, expect, test } from "vitest";
import {
  generateOtpCode,
  getGmailSmtpConfig,
  hashOtpCode,
  isEmailOtpConfigured,
  issueEmailOtp,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  verifyEmailOtpCode,
  verifyOtpHash,
  type EmailOtpRecord,
  type EmailOtpStore,
} from "@/lib/email-otp";

const TEST_SECRET = "test-otp-signing-secret-32-chars-minimum";

function createInMemoryOtpStore() {
  const tokens = new Map<string, EmailOtpRecord>();
  const verifiedEmails = new Map<string, Date>();

  const store: EmailOtpStore = {
    async findByEmail(email) {
      const found = tokens.get(email);
      return found ? { ...found } : null;
    },
    async upsertToken({ email, codeHash, expiresAt, createdAt }) {
      const rec: EmailOtpRecord = {
        id: `otp-${email}`,
        email,
        codeHash,
        attempts: 0,
        expiresAt,
        createdAt,
      };
      tokens.set(email, rec);
      return { ...rec };
    },
    async incrementAttempts(email) {
      const found = tokens.get(email);
      if (!found) throw new Error("Token missing");
      found.attempts += 1;
      return found.attempts;
    },
    async deleteByEmail(email) {
      tokens.delete(email);
    },
    async markEmailVerifiedAndDeleteOtp(email, verifiedAt) {
      verifiedEmails.set(email, verifiedAt);
      tokens.delete(email);
    },
  };

  return { store, tokens, verifiedEmails };
}

describe("Gmail SMTP config helpers", () => {
  test("strips spaces from Google App Passwords and applies default sender", () => {
    expect(isEmailOtpConfigured({})).toBe(false);
    expect(
      getGmailSmtpConfig({
        GMAIL_USER: " sender@gmail.com ",
        GMAIL_APP_PASSWORD: " abcd efgh ijkl mnop ",
      })
    ).toEqual({
      user: "sender@gmail.com",
      pass: "abcdefghijklmnop",
      from: "ChoicePilot <sender@gmail.com>",
    });

    expect(
      getGmailSmtpConfig({
        GMAIL_USER: "sender@gmail.com",
        GMAIL_APP_PASSWORD: "secret",
        EMAIL_FROM: "ChoicePilot Team <sender@gmail.com>",
      })?.from
    ).toBe("ChoicePilot Team <sender@gmail.com>");
  });
});

describe("OTP generation and HMAC hashing", () => {
  test("generates 6-digit numeric codes and verifies email-bound hashes", () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);

    const hash = hashOtpCode("Student@Example.com", code, TEST_SECRET);
    expect(hash).not.toContain(code);
    expect(verifyOtpHash("student@example.com", code, hash, TEST_SECRET)).toBe(true);
    expect(verifyOtpHash("other@example.com", code, hash, TEST_SECRET)).toBe(false);
    expect(verifyOtpHash("student@example.com", "000000", hash, TEST_SECRET)).toBe(false);
  });

  test("throws when AUTH_SECRET is missing", () => {
    expect(() => hashOtpCode("a@b.com", "123456", "")).toThrow(/AUTH_SECRET/);
  });
});

describe("issueEmailOtp and verifyEmailOtpCode", () => {
  test("enforces resend cooldown unless bypassed and hashes stored code", async () => {
    const { store, tokens } = createInMemoryOtpStore();
    const t0 = new Date("2026-12-30T10:00:00Z");

    const first = await issueEmailOtp(store, "User@Example.com", {
      now: t0,
      secret: TEST_SECRET,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const stored = tokens.get("user@example.com");
    expect(stored).toBeDefined();
    expect(stored?.codeHash).not.toBe(first.code);
    expect(stored?.expiresAt.getTime()).toBe(t0.getTime() + OTP_TTL_MS);

    const tooSoon = await issueEmailOtp(store, "user@example.com", {
      now: new Date(t0.getTime() + 15_000),
      secret: TEST_SECRET,
    });
    expect(tooSoon).toEqual({
      ok: false,
      reason: "COOLDOWN",
      retryAfterSeconds: 45,
    });

    const afterCooldown = await issueEmailOtp(store, "user@example.com", {
      now: new Date(t0.getTime() + OTP_RESEND_COOLDOWN_MS),
      secret: TEST_SECRET,
    });
    expect(afterCooldown.ok).toBe(true);
  });

  test("marks email verified and deletes token on valid OTP", async () => {
    const { store, tokens, verifiedEmails } = createInMemoryOtpStore();
    const t0 = new Date("2026-12-30T10:00:00Z");

    const issued = await issueEmailOtp(store, "student@example.com", {
      now: t0,
      secret: TEST_SECRET,
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const verified = await verifyEmailOtpCode(
      store,
      " Student@Example.com ",
      issued.code,
      { now: new Date(t0.getTime() + 30_000), secret: TEST_SECRET }
    );
    expect(verified).toEqual({ ok: true });
    expect(tokens.has("student@example.com")).toBe(false);
    expect(verifiedEmails.has("student@example.com")).toBe(true);
  });

  test("deletes expired tokens and returns EXPIRED", async () => {
    const { store, tokens } = createInMemoryOtpStore();
    const t0 = new Date("2026-12-30T10:00:00Z");

    const issued = await issueEmailOtp(store, "late@example.com", {
      now: t0,
      secret: TEST_SECRET,
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const result = await verifyEmailOtpCode(store, "late@example.com", issued.code, {
      now: new Date(t0.getTime() + OTP_TTL_MS + 1000),
      secret: TEST_SECRET,
    });
    expect(result).toEqual({ ok: false, reason: "EXPIRED" });
    expect(tokens.has("late@example.com")).toBe(false);
  });

  test("locks out and deletes token after max wrong attempts", async () => {
    const { store, tokens } = createInMemoryOtpStore();
    const t0 = new Date("2026-12-30T10:00:00Z");

    const issued = await issueEmailOtp(store, "brute@example.com", {
      now: t0,
      secret: TEST_SECRET,
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const wrongCode = issued.code === "111111" ? "222222" : "111111";

    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) {
      const res = await verifyEmailOtpCode(store, "brute@example.com", wrongCode, {
        now: t0,
        secret: TEST_SECRET,
      });
      expect(res).toEqual({
        ok: false,
        reason: "INVALID_CODE",
        attemptsRemaining: OTP_MAX_ATTEMPTS - i,
      });
    }

    const locked = await verifyEmailOtpCode(store, "brute@example.com", wrongCode, {
      now: t0,
      secret: TEST_SECRET,
    });
    expect(locked).toEqual({ ok: false, reason: "TOO_MANY_ATTEMPTS" });
    expect(tokens.has("brute@example.com")).toBe(false);
  });
});
