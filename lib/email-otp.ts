import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export interface EmailOtpRecord {
  id: string;
  email: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  createdAt: Date;
}

export interface EmailOtpStore {
  findByEmail(email: string): Promise<EmailOtpRecord | null>;
  upsertToken(args: {
    email: string;
    codeHash: string;
    expiresAt: Date;
    createdAt: Date;
  }): Promise<EmailOtpRecord>;
  incrementAttempts(email: string): Promise<number>;
  deleteByEmail(email: string): Promise<void>;
  markEmailVerifiedAndDeleteOtp(email: string, verifiedAt: Date): Promise<void>;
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

/** Computes an HMAC-SHA256 digest binding the OTP code to the normalized email. */
export function hashOtpCode(
  email: string,
  code: string,
  secret?: string
): string {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  return createHmac("sha256", resolveSigningSecret(secret))
    .update(`${normalizedEmail}:${normalizedCode}`)
    .digest("hex");
}

/** Constant-time comparison between a submitted OTP and its stored HMAC hash. */
export function verifyOtpHash(
  email: string,
  code: string,
  storedHash: string,
  secret?: string
): boolean {
  const computedHex = hashOtpCode(email, code, secret);
  const a = Buffer.from(computedHex, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Issues and persists a fresh hashed 6-digit OTP for an email address.
 * Replaces any existing OTP and enforces a 60-second resend cooldown by default.
 */
export async function issueEmailOtp(
  store: EmailOtpStore,
  email: string,
  options: { now?: Date; secret?: string; enforceCooldown?: boolean } = {}
): Promise<IssueOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const now = options.now ?? new Date();
  const enforceCooldown = options.enforceCooldown ?? true;

  if (enforceCooldown) {
    const existing = await store.findByEmail(normalizedEmail);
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
  const codeHash = hashOtpCode(normalizedEmail, code, options.secret);
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await store.upsertToken({
    email: normalizedEmail,
    codeHash,
    expiresAt,
    createdAt: now,
  });

  return { ok: true, code, expiresAt };
}

/**
 * Validates a submitted 6-digit OTP against the active token, enforces max attempts,
 * and atomically marks the user's email as verified on match.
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

  const token = await store.findByEmail(normalizedEmail);
  if (!token) {
    return { ok: false, reason: "NOT_FOUND" };
  }

  if (token.expiresAt.getTime() <= now.getTime()) {
    await store.deleteByEmail(normalizedEmail);
    return { ok: false, reason: "EXPIRED" };
  }

  if (token.attempts >= OTP_MAX_ATTEMPTS) {
    await store.deleteByEmail(normalizedEmail);
    return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
  }

  const isFormatValid = new RegExp(`^\\d{${OTP_LENGTH}}$`).test(normalizedCode);
  const isMatch =
    isFormatValid &&
    verifyOtpHash(normalizedEmail, normalizedCode, token.codeHash, options.secret);

  if (!isMatch) {
    const nextAttempts = await store.incrementAttempts(normalizedEmail);
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await store.deleteByEmail(normalizedEmail);
      return { ok: false, reason: "TOO_MANY_ATTEMPTS" };
    }
    return {
      ok: false,
      reason: "INVALID_CODE",
      attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts),
    };
  }

  await store.markEmailVerifiedAndDeleteOtp(normalizedEmail, now);
  return { ok: true };
}
