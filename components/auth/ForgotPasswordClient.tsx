"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthCardShell, {
  AUTH_INPUT_CLS,
  AUTH_LABEL_CLS,
} from "@/components/auth/AuthCardShell";

/** Two-step email OTP password reset flow: request 6-digit code, then set a new password. */
export default function ForgotPasswordClient({
  emailOtpEnabled,
}: {
  emailOtpEnabled: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function requestResetCode(targetEmail: string): Promise<boolean> {
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: targetEmail }),
    });
    const data = (await res.json()) as {
      error?: string;
      message?: string;
      retryAfterSeconds?: number;
    };

    if (!res.ok) {
      if (typeof data.retryAfterSeconds === "number" && data.retryAfterSeconds > 0) {
        setCooldown(data.retryAfterSeconds);
      }
      setError(data.error ?? "Could not send reset code. Please try again.");
      return false;
    }

    setCooldown(60);
    setNotice(
      data.message ??
        "If a password account exists for this email, a 6-digit reset code has been sent."
    );
    return true;
  }

  async function handleRequestSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    try {
      const ok = await requestResetCode(normalizedEmail);
      if (ok) {
        setEmail(normalizedEmail);
        setStep("reset");
      }
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError(null);
    setNotice(null);
    setResending(true);
    try {
      await requestResetCode(email.trim().toLowerCase());
    } catch {
      setError("Unable to resend code right now. Please try again.");
    } finally {
      setResending(false);
    }
  }

  async function handleResetSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanedCode = code.replace(/\D/g, "");
    if (cleanedCode.length !== 6) {
      setError("Please enter the 6-digit reset code.");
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
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: cleanedCode,
          password,
        }),
      });
      const data = (await res.json()) as { error?: string; reset?: boolean };

      if (!res.ok) {
        setError(data.error ?? "Unable to reset password. Please try again.");
        return;
      }

      router.push("/login?reset=1");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const footer = (
    <>
      Remembered your password?{" "}
      <Link href="/login" className="text-primary hover:underline">
        Back to sign in
      </Link>
    </>
  );

  if (!emailOtpEnabled) {
    return (
      <AuthCardShell
        title="Reset your password"
        error="Password reset email is currently unavailable on this server. Please continue with Google if linked, or contact support."
        footer={footer}
      >
        <Link
          href="/login"
          className="w-full inline-flex items-center justify-center px-6 py-3 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/90 rounded-full transition-colors"
        >
          Back to Sign In
        </Link>
      </AuthCardShell>
    );
  }

  if (step === "reset") {
    return (
      <AuthCardShell
        title="Set a new password"
        notice={notice}
        error={error}
        footer={footer}
      >
        <div className="bg-paper border border-border rounded-xl px-4 py-3 mb-4">
          <p className="data-label text-[10px] font-mono uppercase tracking-wider text-muted mb-1">
            Reset Email
          </p>
          <p className="text-sm font-medium text-ink break-all">{email}</p>
        </div>

        <form onSubmit={handleResetSubmit} noValidate className="flex flex-col gap-4">
          <div>
            <label htmlFor="reset-code" className={AUTH_LABEL_CLS}>
              6-Digit Reset Code
            </label>
            <input
              id="reset-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className={`${AUTH_INPUT_CLS} font-mono text-center text-lg tracking-[0.35em]`}
              required
            />
          </div>

          <div>
            <label htmlFor="reset-new-password" className={AUTH_LABEL_CLS}>
              New Password (min 8 chars)
            </label>
            <input
              id="reset-new-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <div>
            <label htmlFor="reset-confirm-password" className={AUTH_LABEL_CLS}>
              Confirm New Password
            </label>
            <input
              id="reset-confirm-password"
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={AUTH_INPUT_CLS}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full inline-flex items-center justify-center px-6 py-3 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/90 rounded-full transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? "Updating password…" : "Reset Password"}
          </button>
        </form>

        <div className="flex items-center justify-between gap-3 mt-4">
          <button
            type="button"
            onClick={() => {
              setStep("request");
              setCode("");
              setError(null);
              setNotice(null);
            }}
            className="data-label text-[11px] font-mono text-muted hover:text-ink transition-colors"
          >
            ← Use a different email
          </button>

          <button
            type="button"
            onClick={handleResend}
            disabled={resending || cooldown > 0}
            className="data-label text-[11px] font-mono font-semibold text-primary hover:underline disabled:text-muted disabled:no-underline disabled:cursor-not-allowed"
          >
            {resending
              ? "Sending…"
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : "Resend Code"}
          </button>
        </div>
      </AuthCardShell>
    );
  }

  return (
    <AuthCardShell
      title="Reset your password"
      notice={notice}
      error={error}
      footer={footer}
    >
      <p className="text-sm text-muted leading-relaxed mb-5">
        Enter the email address for your ChoicePilot account and we&apos;ll send a 6-digit code to reset your password.
      </p>

      <form onSubmit={handleRequestSubmit} noValidate className="flex flex-col gap-4">
        <div>
          <label htmlFor="reset-email" className={AUTH_LABEL_CLS}>
            Email Address
          </label>
          <input
            id="reset-email"
            type="email"
            placeholder="e.g. you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={AUTH_INPUT_CLS}
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-1 w-full inline-flex items-center justify-center px-6 py-3 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/90 rounded-full transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {loading ? "Sending code…" : "Send Reset Code"}
        </button>
      </form>
    </AuthCardShell>
  );
}
