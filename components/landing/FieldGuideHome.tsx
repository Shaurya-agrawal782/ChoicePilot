"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const EVIDENCE_METRICS = [
  {
    value: "1,835",
    label: "Verified cutoffs",
    detail: "DTE MP R1/R2 · 2024–2025",
  },
  {
    value: "98.4%",
    label: "Historical Safe hit rate",
    detail: "4,635 probes · 2024 → 2025",
  },
  {
    value: "73 / 77",
    label: "Official fee schedules",
    detail: "AFRC MP & institute circulars",
  },
  {
    value: "52 / 77",
    label: "Placement disclosures",
    detail: "T&P and NIRF 2026",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Enter your profile",
    desc: "Tell us your rank, category and preferred branches.",
  },
  {
    num: "02",
    title: "Understand your matches",
    desc: "See Safe, Target and Dream options with a score breakdown.",
  },
  {
    num: "03",
    title: "Compare trade-offs",
    desc: "Check tuition, cutoffs and placement figures side by side.",
  },
  {
    num: "04",
    title: "Order your choices",
    desc: "Reorder your shortlist, add notes, and print or export it.",
  },
] as const;

const ROUTE_NODES = [
  {
    band: "DREAM",
    badgeClass: "bg-dream-bg text-dream",
    cardClass: "bg-surface border-[#C9DFCA]",
    title: "SGSITS Indore",
    meta: "CSE",
    topPct: "16.5%",
  },
  {
    band: "TARGET",
    badgeClass: "bg-target-bg text-target",
    cardClass: "bg-surface border-[#C9DFCA]",
    title: "LNCT Bhopal",
    meta: "CSE",
    topPct: "40.5%",
  },
  {
    band: "SAFE",
    badgeClass: "bg-safe-bg text-safe",
    cardClass: "bg-[#F5FCF2] border-[#93C597]",
    title: "UEC Ujjain",
    meta: "CSE · ₹25K /yr",
    topPct: "64.5%",
  },
] as const;

/** Home / Field Guide landing page matching the Figma v2 design system. */
export default function FieldGuideHome() {
  const router = useRouter();
  const [rankInput, setRankInput] = useState("");

  const digits = rankInput.replace(/\D/g, "");
  const numericRank = digits ? Number(digits) : null;
  const previewRank =
    numericRank && numericRank > 0
      ? numericRank.toLocaleString("en-IN")
      : "48,240";

  function handleQuickStart(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (numericRank && numericRank > 0) {
      router.push(`/predictor?rank=${numericRank}`);
    } else {
      router.push("/predictor");
    }
  }

  return (
    <div className="flex-1 flex flex-col">
      {/* Hero · Rank to shortlist */}
      <section className="bg-paper-soft border-b border-border/70">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10 py-10 md:py-12 lg:py-14 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-10 lg:gap-12 items-center">
          {/* Left column */}
          <div className="max-w-[656px]">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E7F2E6] text-primary font-mono text-[10px] font-medium uppercase tracking-[0.06em]">
              MP B.Tech Counselling
            </span>

            <h1 className="display-heading text-[40px] sm:text-[50px] lg:text-[56px] leading-[1.06] tracking-[-0.03em] mt-5">
              <span className="block text-ink">From JEE rank</span>
              <span className="block text-primary">to a college shortlist.</span>
            </h1>

            <p className="text-[15px] sm:text-[16px] text-muted leading-[1.55] mt-4 max-w-[540px]">
              Find MP engineering colleges by rank, branch and budget. Compare your options using official DTE MP cutoffs.
            </p>

            {/* Quick start form */}
            <form onSubmit={handleQuickStart} className="mt-7">
              <label
                htmlFor="home-rank-input"
                className="block text-[12px] font-semibold text-ink mb-2"
              >
                Start with your JEE Main rank
              </label>
              <div className="bg-surface border border-[#D1E2D3] rounded-[12px] p-1.5 flex items-center gap-2 focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary/50 transition-shadow">
                <input
                  id="home-rank-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 48,240"
                  value={rankInput}
                  onChange={(e) => setRankInput(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent px-3 py-2 font-mono text-[14px] text-ink placeholder:text-muted/65 focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 inline-flex items-center justify-center px-4 sm:px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors whitespace-nowrap"
                >
                  Find my matches →
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-4 text-[12px] sm:text-[13px]">
              <Link
                href="/colleges"
                className="font-semibold text-primary hover:underline"
              >
                Browse colleges without a rank →
              </Link>
              <span className="text-muted/60 hidden sm:inline">·</span>
              <span className="text-muted">Historical data, not guarantees.</span>
            </div>
          </div>

          {/* Right column: Rank-to-shortlist route map */}
          <div
            data-scroll
            data-scroll-speed="0.04"
            className="w-full max-w-[572px] mx-auto lg:mx-0 lg:justify-self-end will-change-transform"
          >
            <div
              className="relative w-full aspect-[572/465] rounded-[26px] bg-map border border-[#D1E2D3] overflow-hidden select-none"
              aria-label="Illustrative rank to shortlist route map"
            >
              {/* Exact exported Figma grid & route vectors */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hero-route-map.svg"
                alt=""
                width={572}
                height={465}
                className="absolute inset-0 w-full h-full object-fill pointer-events-none"
              />

              {/* Top title & EXAMPLE badge */}
              <div className="absolute top-[4.3%] left-[3.5%] right-[3.5%] flex items-center justify-between gap-2">
                <span className="data-label text-[9px] sm:text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                  RANK → SHORTLIST
                </span>
                <span className="data-label px-2 py-0.5 rounded-[6px] bg-[#F5FAF2] text-muted text-[8px] sm:text-[9px] font-mono font-medium uppercase tracking-[0.06em]">
                  EXAMPLE
                </span>
              </div>

              {/* CRL Rank badge */}
              <div
                className="absolute left-[1.6%] bg-forest text-surface rounded-[8px] sm:rounded-[10px] px-2 py-1.5 sm:px-3.5 sm:py-2.5 shadow-sm"
                style={{ top: "44.3%" }}
              >
                <span className="block data-label text-[7px] sm:text-[9px] font-mono uppercase tracking-[0.06em] text-[#D7ECD8]">
                  JEE Main CRL
                </span>
                <span className="block data-label text-[13px] sm:text-[20px] font-mono font-medium leading-tight tracking-tight mt-0.5 tabular-nums">
                  {previewRank}
                </span>
              </div>

              {/* Right route cards aligned to vector curve endpoints */}
              {ROUTE_NODES.map((node) => (
                <div
                  key={node.band}
                  className={`absolute left-[54.8%] right-[3.8%] rounded-[10px] sm:rounded-[12px] border px-2 py-1.5 sm:px-3.5 sm:py-2.5 shadow-xs ${node.cardClass}`}
                  style={{ top: node.topPct }}
                >
                  <span
                    className={`inline-flex items-center px-1.5 py-px sm:py-0.5 rounded-[5px] sm:rounded-[6px] data-label text-[7px] sm:text-[9px] font-mono font-medium uppercase tracking-[0.06em] leading-tight ${node.badgeClass}`}
                  >
                    {node.band}
                  </span>
                  <p className="text-[10.5px] sm:text-[14px] font-semibold text-ink leading-tight mt-0.5 sm:mt-1 truncate">
                    {node.title}
                  </p>
                  <p className="data-label text-[8px] sm:text-[10px] font-mono text-muted leading-tight mt-0.5 truncate">
                    {node.meta}
                  </p>
                </div>
              ))}

              {/* Bottom context */}
              <div className="absolute bottom-[3.4%] left-[3.5%] right-[3.5%]">
                <div className="h-px bg-[#B7D3B8] mb-2" />
                <p className="data-label text-[8px] sm:text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-muted truncate">
                  ILLUSTRATIVE ROUTES · MP DOMICILE / OPEN
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 01 / THE EVIDENCE */}
      <section className="bg-paper py-10 md:py-12">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 mb-5">
            <span className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-muted">
              01 / THE EVIDENCE
            </span>
            <span className="text-[13px] font-semibold text-primary">
              Official sources. Historical outcomes.
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {EVIDENCE_METRICS.map((item) => (
              <div
                key={item.label}
                className="bg-surface border border-border rounded-[16px] p-4 sm:p-5"
              >
                <p className="data-label text-[20px] sm:text-[26px] font-mono font-medium text-ink leading-tight tabular-nums">
                  {item.value}
                </p>
                <p className="text-[13px] font-semibold text-ink mt-1.5">
                  {item.label}
                </p>
                <p className="text-[11px] sm:text-[12px] text-muted mt-0.5 leading-snug">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 02 / FROM RANK TO CHOICE LIST */}
      <section className="bg-tint border-y border-border py-12 md:py-14">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10">
          <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-muted mb-2">
            02 / FROM RANK TO CHOICE LIST
          </p>
          <h2 className="display-heading text-[30px] sm:text-[40px] lg:text-[44px] leading-[1.1] tracking-[-0.03em] text-ink mb-7">
            Four steps to a plan you can trust.
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.num}
                className="bg-surface border border-border rounded-[16px] p-5"
              >
                <span className="inline-flex items-center justify-center px-2 py-1 rounded-[7px] bg-mint text-ink data-label text-[10px] font-mono font-medium">
                  {step.num}
                </span>
                <h3 className="display-heading text-[18px] sm:text-[19px] leading-snug tracking-[-0.02em] text-ink mt-3.5">
                  {step.title}
                </h3>
                <p className="text-[13px] text-muted leading-relaxed mt-1.5">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 03 / DATA HONESTY + Footer */}
      <section className="bg-paper pt-12 pb-10">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="max-w-2xl">
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-muted mb-2">
                03 / DATA HONESTY
              </p>
              <h2 className="display-heading text-[30px] sm:text-[40px] lg:text-[44px] leading-[1.1] tracking-[-0.03em] text-ink">
                When we don&apos;t know, we say so.
              </h2>
              <p className="text-[14px] sm:text-[15px] text-muted leading-relaxed mt-2.5">
                We keep seat pools separate, link verified records to their sources and mark undisclosed figures as unavailable.
              </p>
            </div>

            <Link
              href="/about-data"
              className="shrink-0 self-start md:self-center inline-flex items-center justify-center px-5 py-3 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              Read the methodology →
            </Link>
          </div>

          <div className="mt-10 pt-5 border-t border-border">
            <p className="text-[12px] text-muted">
              ChoicePilot · Historical data is for planning. Verify current DTE MP rules before locking choices.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
