"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";

export interface WorkspaceHeaderProps {
  backHref?: string;
  backLabel?: string;
  active?: "colleges" | "predictor" | "compare" | "about-data" | "dashboard" | "admin";
  mode?: "default" | "admin";
}

const NAV_ITEMS: ReadonlyArray<{
  key: NonNullable<WorkspaceHeaderProps["active"]>;
  href: string;
  label: string;
}> = [
  { key: "colleges", href: "/colleges", label: "Colleges" },
  { key: "predictor", href: "/predictor", label: "Predictor" },
  { key: "compare", href: "/compare", label: "Compare" },
  { key: "dashboard", href: "/dashboard", label: "My list" },
  { key: "about-data", href: "/about-data", label: "Data" },
];

/** Top navigation matching the Field Guide Figma design across desktop and mobile. */
export default function WorkspaceHeader({
  active,
  mode = "default",
}: WorkspaceHeaderProps) {
  const { data: session } = useSession();
  const isSignedIn = Boolean(session?.user?.id);

  const linkClass = (key: NonNullable<WorkspaceHeaderProps["active"]>) =>
    `px-2 md:px-3 py-1.5 rounded-[8px] text-[12px] md:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
      active === key
        ? "bg-tint text-safe"
        : "text-muted hover:text-ink hover:bg-paper"
    }`;

  return (
    <header className="no-print border-b border-border bg-surface sticky top-0 z-20">
      <div className="max-w-[1280px] mx-auto px-5 md:px-10 py-3 md:py-0 md:h-[61px] flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-6">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 shrink-0 group">
            <span
              aria-hidden="true"
              className="inline-flex items-center justify-center w-6 h-6 rounded-[7px] bg-mint text-ink font-mono text-[11px] font-medium leading-none group-hover:bg-safe-bg transition-colors"
            >
              ↗
            </span>
            <span className="display-heading text-[22px] md:text-[24px] leading-none tracking-[-0.02em] text-ink">
              ChoicePilot
            </span>
          </Link>

          <div className="md:hidden shrink-0">
            {mode === "admin" ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-[7px] bg-target-bg text-target font-mono text-[10px] font-medium tracking-wider">
                Admin only
              </span>
            ) : isSignedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center px-3 py-1.5 rounded-[7px] bg-forest text-surface hover:bg-ink font-mono text-[11px] font-medium transition-colors"
              >
                My account
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center px-3 py-1.5 rounded-[7px] bg-forest text-surface hover:bg-ink font-mono text-[11px] font-medium transition-colors"
              >
                Log in
              </Link>
            )}
          </div>
        </div>

        {mode !== "admin" && (
          <nav
            aria-label="Primary navigation"
            className="flex items-center justify-between md:justify-center gap-1 sm:gap-2 overflow-x-auto pb-0.5 md:pb-0 -mx-1 px-1"
          >
            {NAV_ITEMS.map((item) => (
              <Link key={item.key} href={item.href} className={linkClass(item.key)}>
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="hidden md:flex items-center shrink-0">
          {mode === "admin" ? (
            <span className="inline-flex items-center px-3 py-1.5 rounded-[7px] bg-target-bg text-target font-mono text-[11px] font-medium">
              Admin only
            </span>
          ) : isSignedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center px-3.5 py-1.5 rounded-[7px] bg-forest text-surface hover:bg-ink font-mono text-[11px] font-medium transition-colors"
            >
              My account
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center px-3.5 py-1.5 rounded-[7px] bg-forest text-surface hover:bg-ink font-mono text-[11px] font-medium transition-colors"
            >
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
