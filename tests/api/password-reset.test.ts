import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  checkRateLimit: vi.fn(),
  userFindUnique: vi.fn(),
  isEmailOtpConfigured: vi.fn(),
  issueEmailOtp: vi.fn(),
  consumePasswordResetOtp: vi.fn(),
  deleteByEmail: vi.fn(),
  sendPasswordResetOtpEmail: vi.fn(),
  hash: vi.fn(),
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
  consumePasswordResetOtp: mocks.consumePasswordResetOtp,
}));

vi.mock("@/lib/email-otp-store", () => ({
  createPrismaEmailOtpStore: () => ({
    deleteByEmail: mocks.deleteByEmail,
  }),
}));

vi.mock("@/lib/mailer", () => ({
  sendPasswordResetOtpEmail: mocks.sendPasswordResetOtpEmail,
}));

vi.mock("bcryptjs", () => ({
  default: { hash: mocks.hash },
  hash: mocks.hash,
}));

import { POST as forgotPassword } from "@/app/api/auth/forgot-password/route";
import { POST as resetPassword } from "@/app/api/auth/reset-password/route";

function makeReq(url: string, body: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.55",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Forgot and reset password API routes", () => {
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
      passwordHash: "$2a$10$oldHash",
    });
    mocks.issueEmailOtp.mockResolvedValue({
      ok: true,
      code: "654321",
      expiresAt: new Date(Date.now() + 600_000),
    });
    mocks.sendPasswordResetOtpEmail.mockResolvedValue(undefined);
    mocks.deleteByEmail.mockResolvedValue(undefined);
    mocks.hash.mockResolvedValue("$2a$10$newHash");
    mocks.consumePasswordResetOtp.mockResolvedValue({ ok: true });
  });

  test("POST /api/auth/forgot-password avoids enumeration for Google-only or unknown emails", async () => {
    mocks.userFindUnique.mockResolvedValueOnce({
      name: "Google User",
      passwordHash: null,
    });
    const res = await forgotPassword(
      makeReq("http://localhost:3000/api/auth/forgot-password", {
        email: "google@example.com",
      })
    );
    expect(res.status).toBe(200);
    expect(mocks.issueEmailOtp).not.toHaveBeenCalled();
    expect(mocks.sendPasswordResetOtpEmail).not.toHaveBeenCalled();
  });

  test("POST /api/auth/forgot-password issues RESET_PASSWORD OTP and cleans up on SMTP failure", async () => {
    mocks.sendPasswordResetOtpEmail.mockRejectedValueOnce(new Error("SMTP down"));
    const res = await forgotPassword(
      makeReq("http://localhost:3000/api/auth/forgot-password", {
        email: "aarav@example.com",
      })
    );
    expect(res.status).toBe(502);
    expect(mocks.issueEmailOtp).toHaveBeenCalledWith(
      expect.anything(),
      "aarav@example.com",
      { purpose: "RESET_PASSWORD" }
    );
    expect(mocks.deleteByEmail).toHaveBeenCalledWith(
      "aarav@example.com",
      "RESET_PASSWORD"
    );
  });

  test("POST /api/auth/reset-password validates password length and consumes OTP", async () => {
    const shortPw = await resetPassword(
      makeReq("http://localhost:3000/api/auth/reset-password", {
        email: "aarav@example.com",
        code: "654321",
        password: "short",
      })
    );
    expect(shortPw.status).toBe(400);

    mocks.consumePasswordResetOtp.mockResolvedValueOnce({
      ok: false,
      reason: "EXPIRED",
    });
    const expired = await resetPassword(
      makeReq("http://localhost:3000/api/auth/reset-password", {
        email: "aarav@example.com",
        code: "654321",
        password: "NewStrongPassword!123",
      })
    );
    expect(expired.status).toBe(400);

    const ok = await resetPassword(
      makeReq("http://localhost:3000/api/auth/reset-password", {
        email: "Aarav@Example.com",
        code: "654321",
        password: "NewStrongPassword!123",
      })
    );
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ success: true, reset: true });
    expect(mocks.hash).toHaveBeenCalledWith("NewStrongPassword!123", 10);
    expect(mocks.consumePasswordResetOtp).toHaveBeenCalledWith(
      expect.anything(),
      "aarav@example.com",
      "654321",
      "$2a$10$newHash"
    );
  });
});
