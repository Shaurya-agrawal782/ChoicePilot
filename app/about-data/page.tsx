import type { Metadata } from "next";
import Link from "next/link";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";

export const metadata: Metadata = {
  title: "Data Methodology — ChoicePilot",
  description:
    "How ChoicePilot verifies DTE MP cutoffs, backtests Safe/Target/Dream bands, and keeps missing data honest.",
};

const BAND_CARDS = [
  {
    label: "SAFE",
    value: "98.4%",
    range: "≤ 0.80× closing rank",
    desc: "More headroom in historical rounds.",
    bg: "bg-mint",
    labelColor: "text-safe",
  },
  {
    label: "TARGET",
    value: "87.9%",
    range: "> 0.80× to 1.00×",
    desc: "Competitive against historical cutoffs.",
    bg: "bg-target-bg",
    labelColor: "text-target",
  },
  {
    label: "DREAM",
    value: "38.1%",
    range: "> 1.00× to 1.25×",
    desc: "More ambitious against historical cutoffs.",
    bg: "bg-dream-bg",
    labelColor: "text-dream",
  },
] as const;

const CONFIDENCE_ROWS = [
  {
    label: "VERIFIED",
    pillClass: "bg-mint text-safe",
    desc: "This record is backed by an official source that can be checked.",
  },
  {
    label: "PARTIALLY VERIFIED",
    pillClass: "bg-target-bg text-target",
    desc: "Some information is supported, but evidence is incomplete. Check the original record.",
  },
  {
    label: "DEMO",
    pillClass: "bg-tint text-muted",
    desc: "Illustrative only. Do not use this record to make counselling decisions.",
  },
] as const;

const PRINCIPLES = [
  {
    title: "Never mix seat pools",
    desc: "MP Domicile, All India, Open, Female and TFW records remain distinct. Your profile gets evaluated only against the selected category, quota and seat pool.",
  },
  {
    title: "Unavailable means unavailable",
    desc: "We do not guess a fee or salary when trustworthy disclosure is missing (73/77 official fee schedules, 52/77 placement disclosures). Annual tuition is not total cost of attendance.",
  },
  {
    title: "Check the original source",
    desc: "Use DTE MP round PDFs for cutoffs (1,835 verified rows across 2024–2025 R1/R2), AFRC MP or institute circulars for tuition, and T&P or NIRF 2026 for placement figures.",
  },
] as const;

export default function AboutDataPage() {
  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader active="about-data" />
      <PageIntroBand
        eyebrow="TRUST / DATA METHODOLOGY"
        title="Know what the data can tell you."
        subtitle="Historical evidence, clear limits and a source for every verified figure."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10 flex flex-col gap-5">
        {/* Empirical Backtest Dark Card */}
        <section className="bg-forest text-surface rounded-[20px] p-6 sm:p-8">
          <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-mint">
            2024 → 2025 / EMPIRICAL BACKTEST
          </p>
          <h2 className="display-heading text-[28px] sm:text-[34px] leading-tight tracking-[-0.03em] text-surface mt-2">
            How the admission bands performed
          </h2>
          <p className="text-[13px] sm:text-[14px] text-[#D7ECD8] mt-1.5">
            515 cross-year pairs and 4,635 probes. Compare your rank to the historical closing rank for the same pool.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            {BAND_CARDS.map((card) => (
              <div
                key={card.label}
                className={`${card.bg} text-ink rounded-[14px] p-5`}
              >
                <p
                  className={`data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] ${card.labelColor}`}
                >
                  {card.label}
                </p>
                <p className="data-label text-[38px] sm:text-[44px] font-mono font-medium text-ink leading-none mt-2.5 tabular-nums">
                  {card.value}
                </p>
                <p className="text-[12px] font-semibold text-ink mt-3">
                  {card.range}
                </p>
                <p className="text-[12px] text-muted mt-1">{card.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Source Confidence Card */}
        <section className="bg-surface border border-border rounded-[16px] p-6 sm:p-7">
          <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
            SOURCE CONFIDENCE
          </p>
          <h2 className="display-heading text-[24px] sm:text-[26px] tracking-[-0.02em] text-ink mt-1 mb-4">
            What verification labels mean
          </h2>

          <div className="border-t border-border">
            {CONFIDENCE_ROWS.map((row) => (
              <div
                key={row.label}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 py-3.5 border-b border-border/80 last:border-b-0"
              >
                <span
                  className={`self-start inline-flex items-center px-2.5 py-0.5 rounded-[6px] data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] shrink-0 ${row.pillClass}`}
                >
                  {row.label}
                </span>
                <p className="text-[13px] text-muted">{row.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3 Principles Row */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PRINCIPLES.map((item) => (
            <div
              key={item.title}
              className="bg-surface border border-border rounded-[16px] p-5 sm:p-6"
            >
              <h3 className="display-heading text-[19px] tracking-[-0.02em] text-ink">
                {item.title}
              </h3>
              <p className="text-[13px] text-muted leading-relaxed mt-2">
                {item.desc}
              </p>
            </div>
          ))}
        </section>

        {/* Planning Disclaimer */}
        <section className="bg-tint border border-border rounded-[16px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
              PLANNING GUIDANCE ONLY
            </p>
            <p className="text-[13px] text-muted mt-1 leading-relaxed">
              Backtest hit rates are historical outcomes, not personal admission probabilities. Verify current official notices before choice locking.
            </p>
          </div>
          <Link
            href="/predictor"
            className="shrink-0 self-start sm:self-center inline-flex items-center justify-center px-4 py-2 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[12px] font-semibold transition-colors whitespace-nowrap"
          >
            Try predictor →
          </Link>
        </section>
      </div>

      <PlanningFooter />
    </main>
  );
}
