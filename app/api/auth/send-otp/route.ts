import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { formatZodError } from "@/lib/formatters";
import { isEmailOtpConfigured, issueEmailOtp } from "@/lib/email-otp";
import { createPrismaEmailOtpStore } from "@/lib/email-otp-store";
import { sendVerificationOtpEmail } from "@/lib/mailer";

const sendOtpSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(255, "Email address is too long."),
});

const GENERIC_SUCCESS_MESSAGE =
  "If an unverified account exists for this email, a verification code has been sent.";

export async function POST(request: NextRequest) {
  if (!isEmailOtpConfigured()) {
    return NextResponse.json(
      { error: "Email verification is not configured on this server." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = sendOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: formatZodError(parsed.error, "Invalid email address.") },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const clientIp = extractClientIp(request.headers);

  const [pairRate, ipRate] = await Promise.all([
    checkRateLimit(`send-otp:${clientIp}:${normalizedEmail}`, 5, 15 * 60 * 1000, {
      db: prisma,
    }),
    checkRateLimit(`send-otp-ip:${clientIp}`, 15, 15 * 60 * 1000, {
      db: prisma,
    }),
  ]);

  if (!pairRate.allowed || !ipRate.allowed) {
    const retryAfter = Math.max(
      pairRate.retryAfterSeconds,
      ipRate.retryAfterSeconds
    );
    return NextResponse.json(
      { error: "Too many code requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { name: true, emailVerified: true, passwordHash: true },
    });

    if (!user || user.emailVerified || !user.passwordHash) {
      return NextResponse.json({
        success: true,
        message: GENERIC_SUCCESS_MESSAGE,
      });
    }

    const otpStore = createPrismaEmailOtpStore(prisma);
    const issued = await issueEmailOtp(otpStore, normalizedEmail);

    if (!issued.ok) {
      return NextResponse.json(
        {
          error: `Please wait ${issued.retryAfterSeconds}s before requesting another code.`,
          retryAfterSeconds: issued.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(issued.retryAfterSeconds) },
        }
      );
    }

    try {
      await sendVerificationOtpEmail({
        to: normalizedEmail,
        code: issued.code,
        name: user.name,
      });
    } catch (mailError) {
      console.error("Failed to send verification OTP email:", mailError);
      await otpStore.deleteByEmail(normalizedEmail);
      return NextResponse.json(
        {
          error:
            "Could not send verification email right now. Please try again shortly.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (error) {
    console.error("Send OTP API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
