import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  userFindUnique: vi.fn(),
  isEmailOtpConfigured: vi.fn(),
  issueEmailOtp: vi.fn(),
  verifyEmailOtpCode: vi.fn(),
  deleteByEmail: vi.fn(),
  sendVerificationOtpEmail: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
  },
}));

vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>(
    "@/lib/rate-limit"
  );
  return { ...actual, checkRateLimit: mocks.checkRateLimit };
});

vi.mock("@/lib/email-otp", () => ({
  isEmailOtpConfigured: mocks.isEmailOtpConfigured,
  issueEmailOtp: mocks.issueEmailOtp,
  verifyEmailOtpCode: mocks.verifyEmailOtpCode,
}));

vi.mock("@/lib/email-otp-store", () => ({
  createPrismaEmailOtpStore: () => ({
    deleteByEmail: mocks.deleteByEmail,
  }),
}));

vi.mock("@/lib/mailer", () => ({
  sendVerificationOtpEmail: mocks.sendVerificationOtpEmail,
}));

import { POST as sendOtp } from "@/app/api/auth/send-otp/route";
import { POST as verifyOtp } from "@/app/api/auth/verify-otp/route";

function makeReq(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.42",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Email OTP API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isEmailOtpConfigured.mockReturnValue(true);
    mocks.checkRateLimit.mockResolvedValue({
      allowed: true,
      retryAfterSeconds: 0,
      backend: "memory",
    });
    mocks.userFindUnique.mockResolvedValue({
      name: "Aarav",
      emailVerified: null,
      passwordHash: "$2a$10$hash",
    });
    mocks.issueEmailOtp.mockResolvedValue({
      ok: true,
      code: "123456",
      expiresAt: new Date(Date.now() + 600_000),
    });
    mocks.sendVerificationOtpEmail.mockResolvedValue(undefined);
    mocks.deleteByEmail.mockResolvedValue(undefined);
    mocks.verifyEmailOtpCode.mockResolvedValue({ ok: true });
  });

  test("POST /api/auth/send-otp returns 503 when Gmail SMTP is not configured", async () => {
    mocks.isEmailOtpConfigured.mockReturnValueOnce(false);
    const res = await sendOtp(
      makeReq("http://localhost:3000/api/auth/send-otp", {
        email: "aarav@example.com",
      })
    );
    expect(res.status).toBe(503);
  });

  test("POST /api/auth/send-otp avoids account enumeration for verified or missing users", async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null);
    const res = await sendOtp(
      makeReq("http://localhost:3000/api/auth/send-otp", {
        email: "missing@example.com",
      })
    );
    expect(res.status).toBe(200);
    expect(mocks.issueEmailOtp).not.toHaveBeenCalled();
    expect(mocks.sendVerificationOtpEmail).not.toHaveBeenCalled();
  });

  test("POST /api/auth/send-otp cleans up token if Gmail SMTP fails", async () => {
    mocks.sendVerificationOtpEmail.mockRejectedValueOnce(new Error("SMTP down"));
    const res = await sendOtp(
      makeReq("http://localhost:3000/api/auth/send-otp", {
        email: "aarav@example.com",
      })
    );
    expect(res.status).toBe(502);
    expect(mocks.deleteByEmail).toHaveBeenCalledWith("aarav@example.com");
  });

  test("POST /api/auth/send-otp returns 429 during cooldown", async () => {
    mocks.issueEmailOtp.mockResolvedValueOnce({
      ok: false,
      reason: "COOLDOWN",
      retryAfterSeconds: 42,
    });
    const res = await sendOtp(
      makeReq("http://localhost:3000/api/auth/send-otp", {
        email: "aarav@example.com",
      })
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
  });

  test("POST /api/auth/verify-otp validates 6-digit format and handles errors", async () => {
    const bad = await verifyOtp(
      makeReq("http://localhost:3000/api/auth/verify-otp", {
        email: "aarav@example.com",
        code: "12ab",
      })
    );
    expect(bad.status).toBe(400);

    mocks.verifyEmailOtpCode.mockResolvedValueOnce({
      ok: false,
      reason: "TOO_MANY_ATTEMPTS",
    });
    const locked = await verifyOtp(
      makeReq("http://localhost:3000/api/auth/verify-otp", {
        email: "aarav@example.com",
        code: "123456",
      })
    );
    expect(locked.status).toBe(429);

    const ok = await verifyOtp(
      makeReq("http://localhost:3000/api/auth/verify-otp", {
        email: "aarav@example.com",
        code: "123456",
      })
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ success: true, verified: true });
  });
});
