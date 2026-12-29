import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  create: vi.fn(),
  checkRateLimit: vi.fn(),
  hash: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUnique,
      create: mocks.create,
    },
  },
}));

vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>(
    "@/lib/rate-limit"
  );
  return {
    ...actual,
    checkRateLimit: mocks.checkRateLimit,
  };
});

vi.mock("bcryptjs", () => ({
  default: {
    hash: mocks.hash,
  },
  hash: mocks.hash,
}));

vi.mock("@/lib/email-otp", () => ({
  isEmailOtpConfigured: () => false,
  issueEmailOtp: vi.fn(),
}));

import { POST } from "@/app/api/auth/signup/route";

function makeSignupRequest(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3000/api/auth/signup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": "203.0.113.10",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/auth/signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkRateLimit.mockResolvedValue({
      allowed: true,
      retryAfterSeconds: 0,
      backend: "memory",
    });
    mocks.findUnique.mockResolvedValue(null);
    mocks.hash.mockResolvedValue("hashed_pw_value");
    mocks.create.mockImplementation(async ({ data }: { data: { name: string; email: string } }) => ({
      id: "user-new-1",
      name: data.name,
      email: data.email,
      role: "STUDENT",
    }));
  });

  test("returns 400 on malformed JSON body", async () => {
    const res = await POST(makeSignupRequest("{not-valid-json"));
    expect(res.status).toBe(400);
  });

  test("returns 400 on invalid signup fields", async () => {
    const res = await POST(
      makeSignupRequest({
        name: "A",
        email: "invalid-email",
        password: "short",
      })
    );
    expect(res.status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  test("returns 429 with Retry-After when rate limit triggers", async () => {
    mocks.checkRateLimit.mockResolvedValueOnce({
      allowed: false,
      retryAfterSeconds: 42,
      backend: "postgres",
    });

    const res = await POST(
      makeSignupRequest({
        name: "Aarav Sharma",
        email: "aarav@example.com",
        password: "strongpassword123",
      })
    );
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("42");
    expect(mocks.checkRateLimit).toHaveBeenCalledWith(
      "signup:203.0.113.10",
      10,
      15 * 60 * 1000,
      expect.objectContaining({ db: expect.anything() })
    );
  });

  test("returns 409 when normalized email already exists", async () => {
    mocks.findUnique.mockResolvedValueOnce({ id: "existing-user" });

    const res = await POST(
      makeSignupRequest({
        name: "Aarav Sharma",
        email: "Aarav@Example.COM",
        password: "strongpassword123",
      })
    );
    expect(res.status).toBe(409);
    expect(mocks.findUnique).toHaveBeenCalledWith({
      where: { email: "aarav@example.com" },
    });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  test("creates student account cleanly with normalized lowercase email and hashed password", async () => {
    const res = await POST(
      makeSignupRequest({
        name: "Aarav Sharma",
        email: "  Aarav@Example.com ",
        password: "strongpassword123",
      })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.user.email).toBe("aarav@example.com");
    expect(mocks.hash).toHaveBeenCalledWith("strongpassword123", 10);
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        name: "Aarav Sharma",
        email: "aarav@example.com",
        passwordHash: "hashed_pw_value",
      },
    });
  });
});
