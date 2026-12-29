import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";
import { formatZodError } from "@/lib/formatters";
import { isEmailOtpConfigured, issueEmailOtp } from "@/lib/email-otp";
import { createPrismaEmailOtpStore } from "@/lib/email-otp-store";
import { sendVerificationOtpEmail } from "@/lib/mailer";

const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters long.")
    .max(100, "Name must be at most 100 characters long."),
  email: z
    .string()
    .trim()
    .email("Please provide a valid email address.")
    .max(255, "Email address is too long."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long.")
    .max(72, "Password must be at most 72 characters long."),
});

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);

  const rate = await checkRateLimit(`signup:${clientIp}`, 10, 15 * 60 * 1000, {
    db: prisma,
  });
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 }
    );
  }

  try {
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: formatZodError(parsed.error, "Validation failed."),
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email address is already registered." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
      },
    });

    if (isEmailOtpConfigured()) {
      const otpStore = createPrismaEmailOtpStore(prisma);
      let emailSent = false;
      try {
        const issued = await issueEmailOtp(otpStore, normalizedEmail, {
          enforceCooldown: false,
        });
        if (issued.ok) {
          await sendVerificationOtpEmail({
            to: normalizedEmail,
            code: issued.code,
            name,
          });
          emailSent = true;
        }
      } catch (mailError) {
        console.error("Signup OTP email send failed:", mailError);
        await otpStore.deleteByEmail(normalizedEmail).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        requiresVerification: true,
        emailSent,
        message: emailSent
          ? "We sent a 6-digit verification code to your email."
          : "Account created, but we could not send the verification email. Please click Resend Code to try again.",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      });
    }

    return NextResponse.json({
      success: true,
      requiresVerification: false,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Signup API error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
