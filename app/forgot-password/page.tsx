import type { Metadata } from "next";
import ForgotPasswordClient from "@/components/auth/ForgotPasswordClient";
import { isEmailOtpConfigured } from "@/lib/email-otp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reset Password — ChoicePilot",
  description:
    "Reset your ChoicePilot password using a 6-digit email verification code.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordClient emailOtpEnabled={isEmailOtpConfigured()} />;
}
