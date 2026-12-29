import type { Metadata } from "next";
import LoginClient from "@/components/auth/LoginClient";
import {
  formatAuthErrorMessage,
  getSafeCallbackPath,
  isGoogleAuthConfigured,
} from "@/lib/auth-helpers";
import { isEmailOtpConfigured } from "@/lib/email-otp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In — ChoicePilot",
  description:
    "Sign in to ChoicePilot to manage your saved DTE MP engineering routes and preference list.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    callbackUrl?: string;
    verified?: string;
    reset?: string;
  }>;
}) {
  const params = await searchParams;
  const initialNotice =
    params.reset === "1"
      ? "Password updated! You can now sign in with your new password or Continue with Google."
      : params.verified === "1"
        ? "Email verified! You can now sign in with your password or Continue with Google."
        : null;

  return (
    <LoginClient
      googleEnabled={isGoogleAuthConfigured()}
      emailOtpEnabled={isEmailOtpConfigured()}
      initialNotice={initialNotice}
      initialError={formatAuthErrorMessage(params.error)}
      callbackUrl={getSafeCallbackPath(params.callbackUrl)}
    />
  );
}
