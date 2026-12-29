import type { ReactNode } from "react";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";

export const AUTH_INPUT_CLS =
  "w-full bg-surface border border-border rounded-[9px] px-3.5 py-2.5 text-[13px] text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors";

export const AUTH_LABEL_CLS = "block text-[11px] font-semibold text-ink mb-1.5";

const AUTH_BENEFITS = [
  {
    num: "01",
    text: "Save a college and branch from your matches or the directory.",
  },
  {
    num: "02",
    text: "Reorder choices and add private notes.",
  },
  {
    num: "03",
    text: "Print the final sheet or export it to CSV.",
  },
] as const;

/** Shared Field Guide split layout for login, signup, OTP, and password reset screens. */
export default function AuthCardShell({
  title,
  pageTitle,
  pageSubtitle,
  notice = null,
  error,
  children,
  footer,
}: {
  title: string;
  pageTitle?: string;
  pageSubtitle?: string;
  notice?: string | null;
  error: string | null;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader />
      <PageIntroBand
        eyebrow="ACCOUNT / STUDENT ACCESS"
        title={pageTitle ?? title}
        subtitle={
          pageSubtitle ??
          "Keep your private counselling plan, notes and final choice order in one place."
        }
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[440px_minmax(0,1fr)] gap-6 items-start">
          {/* Left Form Card */}
          <div className="w-full bg-surface border border-border rounded-[16px] p-6 sm:p-7">
            <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary mb-1.5">
              PRIVATE STUDENT ACCOUNT
            </p>
            <h2 className="display-heading text-[28px] leading-tight tracking-[-0.02em] text-ink mb-5">
              {title}
            </h2>

            {notice && (
              <div className="bg-safe-bg/60 border border-[#93C597] rounded-[10px] px-4 py-3 mb-4">
                <p className="text-[12px] font-medium text-safe">{notice}</p>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="bg-target-bg/70 border border-[#E6C29B] rounded-[10px] px-4 py-3 mb-4"
              >
                <p className="text-[12px] font-medium text-target">{error}</p>
              </div>
            )}

            {children}

            <div className="mt-5 pt-4 border-t border-border/70 text-[12px] text-muted">
              {footer}
            </div>
          </div>

          {/* Right Forest Feature Panel */}
          <aside className="bg-forest text-surface rounded-[20px] p-7 sm:p-9 lg:p-10">
            <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] bg-mint text-ink data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em]">
              ONLY YOU CAN SEE YOUR NOTES
            </span>

            <h2 className="display-heading text-[32px] sm:text-[42px] leading-[1.08] tracking-[-0.03em] text-surface mt-5">
              Your shortlist. Your order.
            </h2>
            <p className="text-[14px] sm:text-[15px] text-[#D7ECD8] leading-relaxed mt-3 max-w-lg">
              Keep your decisions in one place, even when counselling gets busy.
            </p>

            <div className="mt-8 border-t border-[#315247]">
              {AUTH_BENEFITS.map((item) => (
                <div
                  key={item.num}
                  className="flex items-center gap-3.5 py-4 border-b border-[#315247]"
                >
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-[#24433B] text-mint data-label text-[10px] font-mono font-medium shrink-0">
                    {item.num}
                  </span>
                  <p className="text-[13px] sm:text-[14px] text-surface/95">
                    {item.text}
                  </p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>

      <PlanningFooter />
    </main>
  );
}
