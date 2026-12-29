import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export type OtpPurpose = "VERIFY_EMAIL" | "RESET_PASSWORD";

export interface EmailOtpRecord {
  id: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

export interface EmailOtpStore {
  findByEmail(email: string, purpose?: OtpPurpose): Promise<EmailOtpRecord | null>;
  upsertToken(args: {
    email: string;
    purpose?: OtpPurpose;
    codeHash: string;
    expiresAt: Date;
    createdAt: Date;
  }): Promise<EmailOtpRecord>;
  incrementAttempts(email: string, purpose?: OtpPurpose): Promise<number>;
  deleteByEmail(email: string, purpose?: OtpPurpose): Promise<void>;
  markEmailVerifiedAndDeleteOtp(email: string, verifiedAt: Date): Promise<void>;
  resetPasswordAndClearOtps(
    email: string,
    passwordHash: string,
    verifiedAt: Date
  ): Promise<void>;
}

export type IssueOtpResult =
  | { ok: true; code: string; expiresAt: Date }
  | { ok: false; reason: "COOLDOWN"; retryAfterSeconds: number };

export type VerifyOtpResult =
  | { ok: true }
  | {
      ok: false;
      reason: "NOT_FOUND" | "EXPIRED" | "INVALID_CODE" | "TOO_MANY_ATTEMPTS";
      attemptsRemaining?: number;
    };

/** Returns Gmail SMTP config when both GMAIL_USER and GMAIL_APP_PASSWORD are set. */
export function getGmailSmtpConfig(
  env: Record<string, string | undefined> = process.env
): { user: string; pass: string; from: string } | null {
  const user = env.GMAIL_USER?.trim();
  const rawPass = env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "").trim();
  if (!user || !rawPass) return null;
  const from = env.EMAIL_FROM?.trim() || `ChoicePilot <${user}>`;
  return { user, pass: rawPass, from };
}

/** Returns true when Gmail SMTP OTP delivery is configured. */
export function isEmailOtpConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return Boolean(getGmailSmtpConfig(env));
}

/** Generates a cryptographically secure 6-digit numeric OTP string. */
export function generateOtpCode(): string {
  return randomInt(0, 10 ** OTP_LENGTH)
    .toString()
    .padStart(OTP_LENGTH, "0");
}

function resolveSigningSecret(explicitSecret?: string): string {
  const secret = explicitSecret ?? process.env.AUTH_SECRET;
  if (!secret || !secret.trim()) {
    throw new Error("AUTH_SECRET is required to hash email OTP codes.");
  }
  return secret;
}

/** Computes an HMAC-SHA256 digest binding the OTP code to the normalized email and purpose. */
export function hashOtpCode(
  email: string,
  code: string,
  secret?: string,
  purpose: OtpPurpose = "VERIFY_EMAIL"
): string {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  return createHmac("sha256", resolveSigningSecret(secret))
    .update(`${purpose}:${normalizedEmail}:${normalizedCode}`)
    .digest("hex");
}

/** Constant-time comparison between a submitted OTP and its stored HMAC hash. */
export function verifyOtpHash(
  email: string,
  code: string,
  storedHash: string,
  secret?: string,
  purpose: OtpPurpose = "VERIFY_EMAIL"
): boolean {
  const computedHex = hashOtpCode(email, code, secret, purpose);
  const a = Buffer.from(computedHex, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Issues and persists a fresh hashed 6-digit OTP for an email and purpose.
 * Replaces any existing OTP for that purpose and enforces a 60-second cooldown by default.
 */
export async function issueEmailOtp(
  store: EmailOtpStore,
  email: string,
  options: {
    now?: Date;
    secret?: string;
    enforceCooldown?: boolean;
    purpose?: OtpPurpose;
  } = {}
): Promise<IssueOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const now = options.now ?? new Date();
  const enforceCooldown = options.enforceCooldown ?? true;
  const purpose: OtpPurpose = options.purpose ?? "VERIFY_EMAIL";

  if (enforceCooldown) {
    const existing = await store.findByEmail(normalizedEmail, purpose);
    if (existing) {
      const elapsedMs = now.getTime() - existing.createdAt.getTime();
      if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000)
        );
        return { ok: false, reason: "COOLDOWN", retryAfterSeconds };
      }
    }
  }

  const code = generateOtpCode();
  const codeHash = hashOtpCode(normalizedEmail, code, options.secret, purpose);
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await store.upsertToken({
    email: normalizedEmail,
    purpose,
    codeHash,
    expiresAt,
    createdAt: now,
  });

  return { ok: true, code, expiresAt };
}

async function validateOtpToken(
  store: EmailOtpStore,
  normalizedEmail: string,
  normalizedCode: string,
  purpose: OtpPurpose,
  now: Date,
  secret?: string
): Promise<VerifyOtpResult> {
  const token = await store.findByEmail(normalizedEmail, purpose);
  if (!token) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  if (token.expiresAt.getTime() <= now.getTime()) {
    await store.deleteByEmail(normalizedEmail, purpose);
    return { ok: false, reason: "EXPIRED" };
  }

  if (token.attempts >= OTP_MAX_ATTEMPTS) {
    await store.deleteByEmail(normalizedEmail, purpose);
    return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  }

  const isFormatValid = new RegExp(`^\\d{${OTP_LENGTH}}$`).test(normalizedCode);
  const isMatch =
    isFormatValid &&
    verifyOtpHash(normalizedEmail, normalizedCode, token.codeHash, secret, purpose);

  if (!isMatch) {
    const nextAttempts = await store.incrementAttempts(normalizedEmail, purpose);
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await store.deleteByEmail(normalizedEmail, purpose);
      return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
    }
    return {
      ok: false,
      reason: "INVALID_CODE",
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts),
    };
  }

  return { ok: true };
}

/**
 * Validates a 6-digit email verification OTP and atomically marks the user verified on match.
 */
export async function verifyEmailOtpCode(
  store: EmailOtpStore,
  email: string,
  code: string,
  options: { now?: Date; secret?: string } = {}
): Promise<VerifyOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  const now = options.now ?? new Date();

  const check = await validateOtpToken(
    store,
    normalizedEmail,
    normalizedCode,
    "VERIFY_EMAIL",
    now,
    options.secret
  );
  if (!check.ok) return check;

  await store.markEmailVerifiedAndDeleteOtp(normalizedEmail, now);
  return { ok: true };
}

/**
 * Validates a 6-digit password reset OTP and atomically replaces the user's password hash,
 * marks the email verified, and clears all pending OTP tokens for that email.
 */
export async function consumePasswordResetOtp(
  store: EmailOtpStore,
  email: string,
  code: string,
  newPasswordHash: string,
  options: { now?: Date; secret?: string } = {}
): Promise<VerifyOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  const now = options.now ?? new Date();

  const check = await validateOtpToken(
    store,
    normalizedEmail,
    normalizedCode,
    "RESET_PASSWORD",
    now,
    options.secret
  );
  if (!check.ok) return check;

  await store.resetPasswordAndClearOtps(normalizedEmail, newPasswordHash, now);
  return { ok: true };
}
