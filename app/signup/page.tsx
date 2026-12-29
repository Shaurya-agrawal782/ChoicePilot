import type { Metadata } from "next";
import SignupClient from "@/components/auth/SignupClient";
import {
  formatAuthErrorMessage,
  getSafeCallbackPath,
  isGoogleAuthConfigured,
} from "@/lib/auth-helpers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Account — ChoicePilot",
  description:
    "Create your ChoicePilot student account to save and prioritize MP engineering counselling choices.",
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const params = await searchParams;

  return (
    <SignupClient
      googleEnabled={isGoogleAuthConfigured()}
      initialError={formatAuthErrorMessage(params.error)}
      callbackUrl={getSafeCallbackPath(params.callbackUrl)}
    />
  );
}
