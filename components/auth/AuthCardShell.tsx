import type { ReactNode } from "react";

export const AUTH_INPUT_CLS =
  "w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-sm text-ink placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors";

export const AUTH_LABEL_CLS =
  "data-label text-[10px] font-mono font-semibold uppercase tracking-wider text-muted block mb-1.5";

/** Shared editorial container for login and signup pages. */
export default function AuthCardShell({
  title,
  notice = null,
  error,
  children,
  footer,
}: {
  title: string;
  notice?: string | null;
  error: string | null;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-paper text-ink flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md bg-surface border border-border rounded-2xl p-8 shadow-sm">
        <div className="text-center mb-6">
          <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-2">
            CHOICEPILOT
          </span>
          <h1 className="display-heading text-2xl font-normal leading-tight text-ink">
            {title}
          </h1>
        </div>

        {notice && (
          <div className="bg-safe/8 border border-safe/20 rounded-xl px-4 py-3 mb-5">
            <p className="data-label text-xs font-mono text-safe">{notice}</p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="bg-warning/5 border border-warning/20 rounded-xl px-4 py-3 mb-5"
          >
            <p className="data-label text-xs font-mono text-warning">{error}</p>
          </div>
        )}

        {children}

        <p className="data-label text-xs font-mono text-muted text-center mt-6">
          {footer}
        </p>
      </div>
    </main>
  );
}
