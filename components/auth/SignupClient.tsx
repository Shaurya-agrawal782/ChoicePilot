"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthCardShell, {
  AUTH_INPUT_CLS,
  AUTH_LABEL_CLS,
} from "@/components/auth/AuthCardShell";
import GoogleSignInButton from "@/components/auth/GoogleSignInButton";
import OtpVerificationStep from "@/components/auth/OtpVerificationStep";

/** Field Guide signup client form supporting email registration, Show password, OTP verification, and Google OAuth. */
export default function SignupClient({
  googleEnabled,
  initialError = null,
  callbackUrl = "/dashboard",
}: {
  googleEnabled: boolean;
  initialError?: string | null;
  callbackUrl?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);

  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(60);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!name || !email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    if (name.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password.length > 72) {
      setError("Password must be at most 72 characters.");
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email: normalizedEmail, password }),
      });

      const data = (await res.json()) as {
        error?: string;
        requiresVerification?: boolean;
        emailSent?: boolean;
        message?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Registration failed. Please try again.");
      } else if (data.requiresVerification) {
        setOtpNotice(data.emailSent ? (data.message ?? null) : null);
        setOtpError(
          data.emailSent
            ? null
            : (data.message ?? "Could not send code. Please click Resend Code.")
        );
        setOtpCooldown(data.emailSent ? 60 : 0);
        setOtpEmail(normalizedEmail);
      } else {
        router.push("/login");
      }
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const footer = (
    <div className="flex flex-col items-start gap-2">
      <span>Already have an account?</span>
      <Link
        href="/login"
        className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
      >
        Log in instead
      </Link>
    </div>
  );

  if (otpEmail) {
    return (
      <AuthCardShell
        title="Verify your email"
        pageTitle="Make a plan of your own."
        pageSubtitle="Enter the 6-digit code sent to your inbox to activate your account."
        error={null}
        footer={footer}
      >
        <OtpVerificationStep
          email={otpEmail}
          initialNotice={otpNotice}
          initialError={otpError}
          initialCooldownSeconds={otpCooldown}
          onVerified={() => router.push("/login?verified=1")}
          onBack={() => {
            setOtpEmail(null);
            setError(null);
          }}
          backLabel="← Back to sign up"
        />
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Create your account"
      pageTitle="Make a plan of your own."
      pageSubtitle="Save your shortlist privately and return to it when you're ready."
      error={error}
      footer={footer}
    >
      {googleEnabled && (
        <GoogleSignInButton callbackUrl={callbackUrl} disabled={loading} />
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="signup-name" className={AUTH_LABEL_CLS}>
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-email" className={AUTH_LABEL_CLS}>
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-password" className={AUTH_LABEL_CLS}>
              Password
            </label>
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="mt-2 text-[11px] font-semibold text-primary hover:underline"
            >
              {showPassword ? "Hide password" : "Show password"}
            </button>
            <p className="text-[11px] text-muted mt-1">
              Use a unique password you don&apos;t reuse elsewhere (min 8 chars).
            </p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Creating account…" : "Create account →"}
          </button>
        </div>
      </form>
    </AuthCardShell>
  );
}
