"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import AuthCardShell, {
  AUTH_INPUT_CLS,
  AUTH_LABEL_CLS,
} from "@/components/auth/AuthCardShell";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import OtpVerificationStep from "@/components/auth/OtpVerificationStep";

/** Field Guide login client form supporting credentials, Show password, OTP verification, and Google OAuth. */
export default function LoginClient({
  googleEnabled,
  emailOtpEnabled = false,
  initialNotice = null,
  initialError = null,
  callbackUrl = "/dashboard",
}: {
  googleEnabled: boolean;
  emailOtpEnabled?: boolean;
  initialNotice?: string | null;
  initialError?: string | null;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);

  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const [otpInitialNotice, setOtpInitialNotice] = useState<string | null>(null);
  const [otpInitialError, setOtpInitialError] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(60);

  async function triggerUnverifiedOtp(targetEmail: string) {
    setOtpInitialNotice(null);
    setOtpInitialError(null);
    setOtpCooldown(0);

    try {
      const otpRes = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await otpRes.json()) as {
        error?: string;
        retryAfterSeconds?: number;
      };

      if (otpRes.ok) {
        setOtpInitialNotice(
          "Please verify your email to finish signing in. We sent a 6-digit code to your inbox."
        );
        setOtpCooldown(60);
      } else if (otpRes.status === 429 && data.retryAfterSeconds) {
        setOtpInitialNotice(
          "A verification code was recently sent. Check your inbox or wait to resend."
        );
        setOtpCooldown(data.retryAfterSeconds);
      } else {
        setOtpInitialError(
          data.error ?? "Could not send verification code. Please click Resend Code."
        );
      }
    } catch {
      setOtpInitialError(
        "Could not send verification code right now. Please click Resend Code."
      );
    }

    setOtpEmail(targetEmail);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });

      if (res?.code === "email_not_verified") {
        await triggerUnverifiedOtp(normalizedEmail);
        return;
      }

      if (res?.error) {
        setError("Invalid email or password.");
      } else {
        router.push(callbackUrl);
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpVerified() {
    const verifiedEmail = otpEmail;
    setOtpEmail(null);
    setError(null);

    if (verifiedEmail && password) {
      setLoading(true);
      try {
        const res = await signIn("credentials", {
          email: verifiedEmail,
          password,
          redirect: false,
        });
        if (!res?.error) {
          router.push(callbackUrl);
          router.refresh();
          return;
        }
      } finally {
        setLoading(false);
      }
    }

    setNotice(
      "Email verified! You can now sign in with your password or Continue with Google."
    );
  }

  if (otpEmail) {
    return (
      <AuthCardShell
        title="Verify your email"
        pageTitle="Pick up where you left off."
        pageSubtitle="Enter the 6-digit code sent to your inbox to finish logging in."
        error={null}
        footer={
          <div className="flex flex-col items-start gap-2">
            <span>New to ChoicePilot?</span>
            <Link
              href="/signup"
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
            >
              Create an account
            </Link>
          </div>
        }
      >
        <OtpVerificationStep
          email={otpEmail}
          initialNotice={otpInitialNotice}
          initialError={otpInitialError}
          initialCooldownSeconds={otpCooldown}
          onVerified={handleOtpVerified}
          onBack={() => {
            setOtpEmail(null);
            setError(null);
          }}
          backLabel="← Back to log in"
        />
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Log in"
      pageTitle="Pick up where you left off."
      pageSubtitle="Log in to keep working on your private counselling plan."
      notice={notice}
      error={error}
      footer={
        <div className="flex flex-col items-start gap-2">
          <span>New to ChoicePilot?</span>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
          >
            Create an account
          </Link>
        </div>
      }
    >
      {googleEnabled && (
        <GoogleSignInButton callbackUrl={callbackUrl} disabled={loading} />
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="login-email" className={AUTH_LABEL_CLS}>
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className={AUTH_LABEL_CLS}>
              Password
            </label>
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
            <div className="flex flex-col items-start gap-2.5 mt-2">
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                {showPassword ? "Hide password" : "Show password"}
              </button>

              {emailOtpEnabled && (
                <Link
                  href="/forgot-password"
                  className="inline-flex items-center justify-center px-3 py-1.5 rounded-[8px] border border-border bg-surface hover:bg-tint text-[11px] font-semibold text-primary transition-colors"
                >
                  Forgot password?
                </Link>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Logging in…" : "Log in →"}
          </button>
        </div>
      </form>
    </AuthCardShell>
  );
}
