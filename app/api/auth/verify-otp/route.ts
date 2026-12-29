import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { formatZodError } from "@/lib/formatters";
import { verifyEmailOtpCode } from "@/lib/email-otp";
import { createPrismaEmailOtpStore } from "@/lib/email-otp-store";

const verifyOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(255, "Email address is too long."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Verification code must be 6 digits."),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error, "Invalid verification input.") },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const clientIp = extractClientIp(request.headers);

  const [pairRate, ipRate] = await Promise.all([
    checkRateLimit(
      `verify-otp:${clientIp}:${normalizedEmail}`,
      10,
      15 * 60 * 1000,
      { db: prisma }
    ),
    checkRateLimit(`verify-otp-ip:${clientIp}`, 30, 15 * 60 * 1000, {
      db: prisma,
    }),
  ]);

  if (!pairRate.allowed || !ipRate.allowed) {
    const retryAfter = Math.max(
      pairRate.retryAfterSeconds,
      ipRate.retryAfterSeconds
    );
    return NextResponse.json(
      { error: "Too many verification attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  try {
    const result = await verifyEmailOtpCode(
      createPrismaEmailOtpStore(prisma),
      normalizedEmail,
      parsed.data.code
    );

    if (!result.ok) {
      if (result.reason === "NOT_FOUND") {
        return NextResponse.json(
          {
            error:
              "No active verification code found. Please request a new code.",
          },
          { status: 400 }
        );
      }
      if (result.reason === "EXPIRED") {
        return NextResponse.json(
          {
            error:
              "This verification code has expired. Please request a new code.",
          },
          { status: 400 }
        );
      }
      if (result.reason === "TOO_MANY_ATTEMPTS") {
        return NextResponse.json(
          {
            error: "Too many incorrect attempts. Please request a new code.",
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          error: `Incorrect code. ${result.attemptsRemaining ?? 0} attempt(s) remaining.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, verified: true });
  } catch (error) {
    console.error("Verify OTP API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
