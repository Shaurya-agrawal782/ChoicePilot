import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { formatZodError } from "@/lib/formatters";
import { consumePasswordResetOtp } from "@/lib/email-otp";
import { createPrismaEmailOtpStore } from "@/lib/email-otp-store";

const resetPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(255, "Email address is too long."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Reset code must be 6 digits."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(72, "Password must be at most 72 characters long."),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error, "Invalid password reset input.") },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const clientIp = extractClientIp(request.headers);

  const [pairRate, ipRate] = await Promise.all([
    checkRateLimit(
      `reset-pw:${clientIp}:${normalizedEmail}`,
      10,
      15 * 60 * 1000,
      { db: prisma }
    ),
    checkRateLimit(`reset-pw-ip:${clientIp}`, 30, 15 * 60 * 1000, {
      db: prisma,
    }),
  ]);

  if (!pairRate.allowed || !ipRate.allowed) {
    const retryAfter = Math.max(
      pairRate.retryAfterSeconds,
      ipRate.retryAfterSeconds
    );
    return NextResponse.json(
      { error: "Too many reset attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const result = await consumePasswordResetOtp(
      createPrismaEmailOtpStore(prisma),
      normalizedEmail,
      parsed.data.code,
      passwordHash
    );

    if (!result.ok) {
      if (result.reason === "NOT_FOUND") {
        return NextResponse.json(
          { error: "No active reset code found. Please request a new code." },
          { status: 400 }
        );
      }
      if (result.reason === "EXPIRED") {
        return NextResponse.json(
          { error: "This reset code has expired. Please request a new code." },
          { status: 400 }
        );
      }
      if (result.reason === "TOO_MANY_ATTEMPTS") {
        return NextResponse.json(
          { error: "Too many incorrect attempts. Please request a new code." },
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

    return NextResponse.json({ success: true, reset: true });
  } catch (error) {
    console.error("Reset password API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
