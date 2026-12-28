"use client";

import { useEffect } from "react";
import Link from "next/link";
import WorkspaceHeader from "@/components/WorkspaceHeader";

export interface RouteErrorProps {
  error: Error & { digest?: string };
  unstable_retry?: () => void;
  reset: () => void;
}

export function RouteErrorFallback({
  label,
  title,
  message,
  backHref = "/",
  backLabel = "← Home",
  error,
  unstable_retry,
  reset,
}: RouteErrorProps & {
  label: string;
  title: string;
  message: string;
  backHref?: string;
  backLabel?: string;
}) {
  useEffect(() => {
    console.error(`[${label}] route error:`, error);
  }, [label, error]);

  const handleRetry = () => {
    if (unstable_retry) {
      unstable_retry();
    } else {
      reset();
    }
  };

  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader backHref={backHref} backLabel={backLabel} />

      <div className="max-w-xl mx-auto px-6 pt-24 text-center">
        <span className="data-label text-[10px] font-mono font-bold tracking-widest px-2.5 py-1 rounded border uppercase text-warning bg-warning/5 border-warning/20">
          {label}
        </span>
        <h1 className="display-heading text-3xl sm:text-4xl font-normal leading-tight text-ink mt-6 mb-3">
          {title}
        </h1>
        <p className="text-sm text-muted mb-6 leading-relaxed">{message}</p>
        {error.digest && (
          <p className="data-label text-[10px] font-mono text-muted/70 mb-6">
            Reference ID: {error.digest}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/95 rounded-full transition-colors cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href={backHref}
            className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-ink border border-border bg-surface hover:border-primary/40 rounded-full transition-colors"
          >
            {backLabel}
          </Link>
        </div>
      </div>
    </main>
  );
}

export function RouteLoadingSkeleton({
  eyebrow,
  cards = 4,
  active,
  backHref = "/",
  backLabel = "← Home",
}: {
  eyebrow: string;
  cards?: number;
  active?: "colleges" | "predictor" | "about-data" | "dashboard" | "admin";
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader backHref={backHref} backLabel={backLabel} active={active} />

      <div className="max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-10">
        <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-3">
          {eyebrow}
        </span>
        <div className="h-10 w-72 max-w-full bg-border/40 rounded-lg animate-pulse mb-3" />
        <div className="h-4 w-96 max-w-full bg-border/30 rounded animate-pulse" />
      </div>

      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array.from({ length: cards }).map((_, idx) => (
            <div
              key={idx}
              className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4"
            >
              <div className="h-4 w-24 bg-border/40 rounded animate-pulse" />
              <div className="h-6 w-3/4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 w-1/2 bg-border/30 rounded animate-pulse" />
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border/40">
                <div className="h-8 bg-border/30 rounded animate-pulse" />
                <div className="h-8 bg-border/30 rounded animate-pulse" />
                <div className="h-8 bg-border/30 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
