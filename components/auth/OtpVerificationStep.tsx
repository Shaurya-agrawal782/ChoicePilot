"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AUTH_INPUT_CLS, AUTH_LABEL_CLS } from "@/components/auth/AuthCardShell";

/** Shared 6-digit email OTP verification form used on signup and unverified sign-in. */
export default function OtpVerificationStep({
  email,
  initialNotice = null,
  initialError = null,
  initialCooldownSeconds = 60,
  onVerified,
  onBack,
  backLabel = "← Use a different email",
}: {
  email: string;
  initialNotice?: string | null;
  initialError?: string | null;
  initialCooldownSeconds?: number;
  onVerified: () => void;
  onBack?: () => void;
  backLabel?: string;
}) {
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [error, setError] = useState<string | null>(initialError);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldownSeconds);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleVerify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleaned = code.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: cleaned }),
      });

      const data = (await res.json()) as { error?: string; verified?: boolean };
      if (!res.ok) {
        setError(data.error ?? "Invalid verification code. Please try again.");
        return;
      }

      onVerified();
    } catch {
      setError("Unable to verify code right now. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    setError(null);
    setNotice(null);
    setResending(true);

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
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
        setError(data.error ?? "Could not send verification code. Please try again.");
        return;
      }

      setCooldown(60);
      setNotice(
        data.message ?? "A fresh 6-digit verification code has been sent to your email."
      );
    } catch {
      setError("Unable to send code right now. Please check your connection.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-paper border border-border rounded-xl px-4 py-3">
        <p className="data-label text-[10px] font-mono uppercase tracking-wider text-muted mb-1">
          Verification Email
        </p>
        <p className="text-sm font-medium text-ink break-all">{email}</p>
      </div>

      {notice && (
        <div className="bg-safe/8 border border-safe/20 rounded-xl px-4 py-3">
          <p className="data-label text-xs font-mono text-safe">{notice}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="bg-warning/5 border border-warning/20 rounded-xl px-4 py-3"
        >
          <p className="data-label text-xs font-mono text-warning">{error}</p>
        </div>
      )}

      <form onSubmit={handleVerify} noValidate className="flex flex-col gap-4">
        <div>
          <label htmlFor="verify-otp" className={AUTH_LABEL_CLS}>
            6-Digit Verification Code
          </label>
          <input
            id="verify-otp"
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

        <button
          type="submit"
          disabled={verifying}
          className="w-full inline-flex items-center justify-center px-6 py-3 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/90 rounded-full transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {verifying ? "Verifying…" : "Verify Email"}
        </button>
      </form>

      <div className="flex items-center justify-between gap-3 pt-1">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="data-label text-[11px] font-mono text-muted hover:text-ink transition-colors"
          >
            {backLabel}
          </button>
        ) : (
          <span />
        )}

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
    </div>
  );
}
