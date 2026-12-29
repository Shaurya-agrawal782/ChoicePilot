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

/** Interactive registration form supporting email signup, OTP verification, and optional Google OAuth. */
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
        setOtpError(data.emailSent ? null : (data.message ?? "Could not send code. Please click Resend Code."));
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

  if (otpEmail) {
    return (
      <AuthCardShell
        title="Verify your email"
        error={null}
        footer={
          <>
            Already verified?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Sign in
            </Link>
          </>
        }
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
      error={error}
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-primary hover:underline">
            Sign in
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
            <label htmlFor="signup-name" className={AUTH_LABEL_CLS}>
              Full Name
            </label>
            <input
              id="signup-name"
              type="text"
              placeholder="e.g. John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-email" className={AUTH_LABEL_CLS}>
              Email Address
            </label>
            <input
              id="signup-email"
              type="email"
              placeholder="e.g. you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <label htmlFor="signup-password" className={AUTH_LABEL_CLS}>
              Password (min 8 chars)
            </label>
            <input
              id="signup-password"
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
            {loading ? "Creating account…" : "Sign Up"}
          </button>
        </div>
      </form>
    </AuthCardShell>
  );
}
