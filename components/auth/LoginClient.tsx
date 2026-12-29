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

/** Interactive client form for email/password, OTP email verification, and optional Google OAuth login. */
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
        message?: string;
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
        error={null}
        footer={
          <>
            Need another account?{" "}
            <Link href="/signup" className="text-primary hover:underline">
              Sign up
            </Link>
          </>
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
          backLabel="← Back to sign in"
        />
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Sign in to your account"
      notice={notice}
      error={error}
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-primary hover:underline">
            Sign up
          </Link>
        </>
      }
    >
      {googleEnabled && (
        <GoogleSignInButton callbackUrl={callbackUrl} disabled={loading} />
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="login-email" className={AUTH_LABEL_CLS}>
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              placeholder="e.g. you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="login-password"
                className="data-label text-[10px] font-mono font-semibold uppercase tracking-wider text-muted"
              >
                Password
              </label>
              {emailOtpEnabled && (
                <Link
                  href="/forgot-password"
                  className="data-label text-[10px] font-mono font-semibold text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              )}
            </div>
            <input
              id="login-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full inline-flex items-center justify-center px-6 py-3 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/90 rounded-full transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </div>
      </form>
    </AuthCardShell>
  );
}
