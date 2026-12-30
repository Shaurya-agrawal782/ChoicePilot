"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import AnimatedHeroRouteMap from "@/components/landing/AnimatedHeroRouteMap";
import AnimatedCounter from "@/components/ui/AnimatedCounter";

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

const EASE_OUT_EXPO = [0.22, 1, 0.36, 1] as const;

/** Home / Field Guide landing page matching the Figma v2 design system with motion choreography. */
export default function FieldGuideHome() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [rankInput, setRankInput] = useState("");
  const [introReady, setIntroReady] = useState(true);

  // Sync hero entrance with PlottedRoutePreloader lift on first tab visit.
  useEffect(() => {
    if (shouldReduceMotion) return;
    if (document.documentElement.dataset.cpIntro !== "play") return;

    const rafId = window.requestAnimationFrame(() => setIntroReady(false));
    const onLift = () => setIntroReady(true);
    window.addEventListener("cp:intro-lift", onLift, { once: true });
    const safetyTimer = window.setTimeout(() => setIntroReady(true), 1450);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("cp:intro-lift", onLift);
      window.clearTimeout(safetyTimer);
    };
  }, [shouldReduceMotion]);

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
            <motion.span
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{
                opacity: introReady ? 1 : 0,
                y: introReady ? 0 : 10,
              }}
              transition={{ duration: 0.42, delay: 0.04, ease: EASE_OUT_EXPO }}
              className="inline-flex items-center px-3 py-1 rounded-full bg-[#E7F2E6] text-primary font-mono text-[10px] font-medium uppercase tracking-[0.06em]"
            >
              MP B.Tech Counselling
            </motion.span>

            <motion.h1
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{
                opacity: introReady ? 1 : 0,
                y: introReady ? 0 : 16,
              }}
              transition={{ duration: 0.5, delay: 0.1, ease: EASE_OUT_EXPO }}
              className="display-heading text-[40px] sm:text-[50px] lg:text-[56px] leading-[1.06] tracking-[-0.03em] mt-5"
            >
              <span className="block text-ink">From JEE rank</span>
              <span className="block text-primary">to a college shortlist.</span>
            </motion.h1>

            <motion.p
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{
                opacity: introReady ? 1 : 0,
                y: introReady ? 0 : 12,
              }}
              transition={{ duration: 0.48, delay: 0.18, ease: EASE_OUT_EXPO }}
              className="text-[15px] sm:text-[16px] text-muted leading-[1.55] mt-4 max-w-[540px]"
            >
              Find MP engineering colleges by rank, branch and budget. Compare your options using official DTE MP cutoffs.
            </motion.p>

            {/* Quick start form */}
            <motion.form
              onSubmit={handleQuickStart}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{
                opacity: introReady ? 1 : 0,
                y: introReady ? 0 : 14,
              }}
              transition={{ duration: 0.48, delay: 0.25, ease: EASE_OUT_EXPO }}
              className="mt-7"
            >
              <label
                htmlFor="home-rank-input"
                className="block text-[12px] font-semibold text-ink mb-2"
              >
                Start with your JEE Main rank
              </label>
              <div className="bg-surface border border-[#D1E2D3] rounded-[12px] p-1.5 flex items-center gap-2 focus-within:ring-2 focus-within:ring-primary/25 focus-within:border-primary/50 transition-shadow shadow-[0_6px_22px_-16px_rgba(16,46,39,0.22)]">
                <input
                  id="home-rank-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="e.g. 48,240"
                  value={rankInput}
                  onChange={(e) => setRankInput(e.target.value)}
                  className="flex-1 min-w-0 bg-transparent px-3 py-2 font-mono text-[14px] text-ink placeholder:text-muted/65 focus:outline-none"
                />
                <motion.button
                  type="submit"
                  whileHover={shouldReduceMotion ? undefined : { scale: 1.02 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                  transition={{ type: "spring", stiffness: 450, damping: 28 }}
                  className="shrink-0 inline-flex items-center justify-center px-4 sm:px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors whitespace-nowrap"
                >
                  Find my matches →
                </motion.button>
              </div>
            </motion.form>

            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{
                opacity: introReady ? 1 : 0,
                y: introReady ? 0 : 10,
              }}
              transition={{ duration: 0.45, delay: 0.32, ease: EASE_OUT_EXPO }}
              className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-4 text-[12px] sm:text-[13px]"
            >
              <Link
                href="/colleges"
                className="font-semibold text-primary hover:underline"
              >
                Browse colleges without a rank →
              </Link>
              <span className="text-muted/60 hidden sm:inline">·</span>
              <span className="text-muted">Historical data, not guarantees.</span>
            </motion.div>
          </div>

          {/* Right column: Interactive live animated route map */}
          <div
            data-scroll
            data-scroll-speed="0.04"
            className="w-full max-w-[572px] mx-auto lg:mx-0 lg:justify-self-end will-change-transform"
          >
            <AnimatedHeroRouteMap
              previewRank={previewRank}
              introReady={introReady}
            />
          </div>
        </div>
      </section>

      {/* 01 / THE EVIDENCE */}
      <section className="bg-paper py-10 md:py-12">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 mb-5"
          >
            <span className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-muted">
              01 / THE EVIDENCE
            </span>
            <span className="text-[13px] font-semibold text-primary">
              Official sources. Historical outcomes.
            </span>
          </motion.div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {EVIDENCE_METRICS.map((item, idx) => (
              <motion.div
                key={item.label}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.07,
                  ease: EASE_OUT_EXPO,
                }}
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : { y: -3, transition: { type: "spring", stiffness: 380, damping: 26 } }
                }
                className="bg-surface border border-border hover:border-border-strong rounded-[16px] p-4 sm:p-5 transition-colors hover:shadow-[0_10px_28px_-20px_rgba(16,46,39,0.28)]"
              >
                <p className="data-label text-[20px] sm:text-[26px] font-mono font-medium text-ink leading-tight tabular-nums">
                  <AnimatedCounter value={item.value} />
                </p>
                <p className="text-[13px] font-semibold text-ink mt-1.5">
                  {item.label}
                </p>
                <p className="text-[11px] sm:text-[12px] text-muted mt-0.5 leading-snug">
                  {item.detail}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 02 / FROM RANK TO CHOICE LIST */}
      <section className="bg-tint border-y border-border py-12 md:py-14">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
          >
            <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-muted mb-2">
              02 / FROM RANK TO CHOICE LIST
            </p>
            <h2 className="display-heading text-[30px] sm:text-[40px] lg:text-[44px] leading-[1.1] tracking-[-0.03em] text-ink mb-7">
              Four steps to a plan you can trust.
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WORKFLOW_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.46,
                  delay: idx * 0.08,
                  ease: EASE_OUT_EXPO,
                }}
                whileHover={
                  shouldReduceMotion
                    ? undefined
                    : { y: -4, transition: { type: "spring", stiffness: 380, damping: 26 } }
                }
                className="bg-surface border border-border hover:border-border-strong rounded-[16px] p-5 transition-colors hover:shadow-[0_12px_30px_-22px_rgba(16,46,39,0.3)] group"
              >
                <span className="inline-flex items-center justify-center px-2 py-1 rounded-[7px] bg-mint text-ink data-label text-[10px] font-mono font-medium transition-colors group-hover:bg-forest group-hover:text-mint">
                  {step.num}
                </span>
                <h3 className="display-heading text-[18px] sm:text-[19px] leading-snug tracking-[-0.02em] text-ink mt-3.5">
                  {step.title}
                </h3>
                <p className="text-[13px] text-muted leading-relaxed mt-1.5">
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 03 / DATA HONESTY + Footer */}
      <section className="bg-paper pt-12 pb-10">
        <div className="max-w-[1280px] mx-auto px-5 md:px-10">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-6"
          >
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

            <motion.div
              whileHover={shouldReduceMotion ? undefined : { scale: 1.03 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              className="shrink-0 self-start md:self-center"
            >
              <Link
                href="/about-data"
                className="inline-flex items-center justify-center px-5 py-3 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors whitespace-nowrap"
              >
                Read the methodology →
              </Link>
            </motion.div>
          </motion.div>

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
