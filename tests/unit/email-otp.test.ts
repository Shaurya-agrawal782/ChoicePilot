import { describe, expect, test } from "vitest";
import {
  consumePasswordResetOtp,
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
  type OtpPurpose,
} from "@/lib/email-otp";

const TEST_SECRET = "test-otp-signing-secret-32-chars-minimum";

function createInMemoryOtpStore() {
  const tokens = new Map<string, EmailOtpRecord>();
  const verifiedEmails = new Map<string, Date>();
  const passwordHashes = new Map<string, string>();
  const key = (email: string, purpose: OtpPurpose = "VERIFY_EMAIL") =>
    `${email}:${purpose}`;

  const store: EmailOtpStore = {
    async findByEmail(email, purpose = "VERIFY_EMAIL") {
      const found = tokens.get(key(email, purpose));
      return found ? { ...found } : null;
    },
    async upsertToken({
      email,
      purpose = "VERIFY_EMAIL",
      codeHash,
      expiresAt,
      createdAt,
    }) {
      const rec: EmailOtpRecord = {
        id: `otp-${email}-${purpose}`,
        email,
        purpose,
        codeHash,
        attempts: 0,
        expiresAt,
        createdAt,
      };
      tokens.set(key(email, purpose), rec);
      return { ...rec };
    },
    async incrementAttempts(email, purpose = "VERIFY_EMAIL") {
      const found = tokens.get(key(email, purpose));
      if (!found) throw new Error("Token missing");
      found.attempts += 1;
      return found.attempts;
    },
    async deleteByEmail(email, purpose = "VERIFY_EMAIL") {
      tokens.delete(key(email, purpose));
    },
    async markEmailVerifiedAndDeleteOtp(email, verifiedAt) {
      verifiedEmails.set(email, verifiedAt);
      tokens.delete(key(email, "VERIFY_EMAIL"));
    },
    async resetPasswordAndClearOtps(email, passwordHash, verifiedAt) {
      passwordHashes.set(email, passwordHash);
      verifiedEmails.set(email, verifiedEmails.get(email) ?? verifiedAt);
      tokens.delete(key(email, "VERIFY_EMAIL"));
      tokens.delete(key(email, "RESET_PASSWORD"));
    },
  };

  return { store, tokens, verifiedEmails, passwordHashes, key };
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
  test("generates 6-digit numeric codes and verifies email + purpose-bound hashes", () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);

    const hash = hashOtpCode("Student@Example.com", code, TEST_SECRET, "VERIFY_EMAIL");
    expect(hash).not.toContain(code);
    expect(verifyOtpHash("student@example.com", code, hash, TEST_SECRET, "VERIFY_EMAIL")).toBe(true);
    expect(verifyOtpHash("student@example.com", code, hash, TEST_SECRET, "RESET_PASSWORD")).toBe(false);
    expect(verifyOtpHash("other@example.com", code, hash, TEST_SECRET, "VERIFY_EMAIL")).toBe(false);
    expect(verifyOtpHash("student@example.com", "000000", hash, TEST_SECRET, "VERIFY_EMAIL")).toBe(false);
  });

  test("throws when AUTH_SECRET is missing", () => {
    expect(() => hashOtpCode("a@b.com", "123456", "")).toThrow(/AUTH_SECRET/);
  });
});

describe("issueEmailOtp, verifyEmailOtpCode, and consumePasswordResetOtp", () => {
  test("enforces resend cooldown unless bypassed and hashes stored code", async () => {
    const { store, tokens, key } = createInMemoryOtpStore();
    const t0 = new Date("2026-12-30T10:00:00Z");

    const first = await issueEmailOtp(store, "User@Example.com", {
      now: t0,
      secret: TEST_SECRET,
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const stored = tokens.get(key("user@example.com"));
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

  test("isolates VERIFY_EMAIL and RESET_PASSWORD tokens and resets password cleanly", async () => {
    const { store, tokens, verifiedEmails, passwordHashes, key } =
      createInMemoryOtpStore();
    const t0 = new Date("2026-12-30T10:00:00Z");

    const verifyIssued = await issueEmailOtp(store, "student@example.com", {
      now: t0,
      secret: TEST_SECRET,
      purpose: "VERIFY_EMAIL",
    });
    const resetIssued = await issueEmailOtp(store, "student@example.com", {
      now: t0,
      secret: TEST_SECRET,
      purpose: "RESET_PASSWORD",
    });
    expect(verifyIssued.ok && resetIssued.ok).toBe(true);
    if (!verifyIssued.ok || !resetIssued.ok) return;

    // A VERIFY_EMAIL code cannot be used to reset the password
    const wrongPurpose = await consumePasswordResetOtp(
      store,
      "student@example.com",
      verifyIssued.code,
      "$2a$10$newHash",
      { now: t0, secret: TEST_SECRET }
    );
    expect(wrongPurpose.ok).toBe(false);
    expect(passwordHashes.has("student@example.com")).toBe(false);

    // The RESET_PASSWORD code updates password, verifies email, and clears both tokens
    const ok = await consumePasswordResetOtp(
      store,
      " Student@Example.com ",
      resetIssued.code,
      "$2a$10$newHash",
      { now: new Date(t0.getTime() + 10_000), secret: TEST_SECRET }
    );
    expect(ok).toEqual({ ok: true });
    expect(passwordHashes.get("student@example.com")).toBe("$2a$10$newHash");
    expect(verifiedEmails.has("student@example.com")).toBe(true);
    expect(tokens.has(key("student@example.com", "VERIFY_EMAIL"))).toBe(false);
    expect(tokens.has(key("student@example.com", "RESET_PASSWORD"))).toBe(false);
  });

  test("marks email verified and deletes token on valid OTP", async () => {
    const { store, tokens, verifiedEmails, key } = createInMemoryOtpStore();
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
    expect(tokens.has(key("student@example.com"))).toBe(false);
    expect(verifiedEmails.has("student@example.com")).toBe(true);
  });

  test("deletes expired tokens and returns EXPIRED", async () => {
    const { store, tokens, key } = createInMemoryOtpStore();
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
    expect(tokens.has(key("late@example.com"))).toBe(false);
  });

  test("locks out and deletes token after max wrong attempts", async () => {
    const { store, tokens, key } = createInMemoryOtpStore();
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
    expect(tokens.has(key("brute@example.com"))).toBe(false);
  });
});
