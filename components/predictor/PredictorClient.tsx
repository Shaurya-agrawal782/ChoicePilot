"use client";

import { useState, useEffect, useMemo, useRef, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion } from "motion/react";
import type { Category, DomicileQuota, SeatPool } from "@prisma/client";
import PageIntroBand from "@/components/PageIntroBand";
import ScoreBar from "@/components/ui/ScoreBar";
import { formatFee, isSafeHttpUrl } from "@/lib/formatters";
import {
  BAND_CONFIG,
  BRANCH_OPTIONS,
  CATEGORY_LABELS,
  CATEGORY_OPTIONS,
  CONFIDENCE_BADGE_MAP,
  PRIORITY_OPTIONS,
  QUOTA_LABELS,
  QUOTA_OPTIONS,
  RANK_TYPE_LABELS,
  SEAT_POOL_LABELS,
  SEAT_POOL_OPTIONS,
  TYPE_LABELS,
} from "@/lib/constants";
import type {
  ChanceBand,
  Priority,
  Recommendation,
} from "@/lib/recommendation-engine/calculate-match";

interface PredictorResult {
  recommendations: {
    dream: Recommendation[];
    target: Recommendation[];
    safe: Recommendation[];
  };
  counts: { dream: number; target: number; safe: number; total: number };
  category?: Category;
  quota?: DomicileQuota;
  seatPool?: SeatPool;
  poolNotice?: string;
  notice: string;
}

const BAND_NOTE: Record<ChanceBand, string> = {
  SAFE: "More room against the historical closing rank.",
  TARGET: "Competitive near the historical closing rank.",
  DREAM: "A reach based on the historical closing rank.",
};

function branchesFor(current: string, others: string[]) {
  return BRANCH_OPTIONS.filter(
    (b) => b.value === current || !others.includes(b.value)
  );
}

interface PredictorClientProps {
  availableCities: string[];
  initialRank?: string;
  initialBranches?: string[];
  initialCity?: string;
  initialMaxFee?: string;
  initialPriority?: Priority;
  initialCategory?: Category;
  initialQuota?: DomicileQuota;
  initialSeatPool?: SeatPool;
}

/** Field Guide Predictor implementing both Figma 03 (Setup) and 04 (Results + Dossier) screens. */
export default function PredictorClient({
  availableCities,
  initialRank,
  initialBranches = [],
  initialCity,
  initialMaxFee,
  initialPriority,
  initialCategory,
  initialQuota,
  initialSeatPool,
}: PredictorClientProps) {
  const matchedCity =
    initialCity &&
    availableCities.find((c) => c.toLowerCase() === initialCity.toLowerCase());

  const initialRankNum = initialRank ? parseInt(initialRank, 10) : NaN;
  const shouldAutoRun = Boolean(
    initialRank &&
      !Number.isNaN(initialRankNum) &&
      initialRankNum > 0 &&
      initialBranches.length > 0
  );
  const initialBranchesKey = initialBranches.join(",");

  const [rank, setRank] = useState(initialRank ?? "");
  const [pref1, setPref1] = useState(initialBranches[0] ?? "");
  const [pref2, setPref2] = useState(initialBranches[1] ?? "");
  const [pref3, setPref3] = useState(initialBranches[2] ?? "");
  const [city, setCity] = useState(matchedCity ?? "");
  const [maxFee, setMaxFee] = useState(initialMaxFee ?? "");
  const [priority, setPriority] = useState<Priority>(initialPriority ?? "BALANCED");
  const [category, setCategory] = useState<Category>(initialCategory ?? "GENERAL");
  const [quota, setQuota] = useState<DomicileQuota>(initialQuota ?? "MP_DOMICILE");
  const [seatPool, setSeatPool] = useState<SeatPool>(initialSeatPool ?? "OPEN");

  const router = useRouter();
  const { data: session, status } = useSession();
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const savedOverridesRef = useRef<Map<string, boolean>>(new Map());

  const [loading, setLoading] = useState(shouldAutoRun);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictorResult | null>(null);
  const [bandFilter, setBandFilter] = useState<"ALL" | ChanceBand>("ALL");
  const [activeProgramId, setActiveProgramId] = useState<string | null>(null);
  const [selectedRoutes, setSelectedRoutes] = useState<Recommendation[]>([]);
  const [selectionWarning, setSelectionWarning] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.id) return;
    const controller = new AbortController();
    let active = true;

    fetch("/api/saved-routes", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        const ids = new Set(
          (data as { programId?: string }[])
            .map((item) => item.programId)
            .filter((id): id is string => Boolean(id))
        );
        for (const [programId, shouldBeSaved] of savedOverridesRef.current) {
          if (shouldBeSaved) ids.add(programId);
          else ids.delete(programId);
        }
        setSavedIds(Array.from(ids));
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error("Error fetching saved routes:", err);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [session?.user?.id, status]);

  useEffect(() => {
    if (!shouldAutoRun) return;
    const branches = initialBranchesKey.split(",").filter(Boolean);
    const controller = new AbortController();
    let active = true;

    const payload: Record<string, unknown> = {
      rank: initialRankNum,
      preferredBranches: branches,
      priority: initialPriority ?? "BALANCED",
      category: initialCategory ?? "GENERAL",
      quota: initialQuota ?? "MP_DOMICILE",
      seatPool: initialSeatPool ?? "OPEN",
    };
    if (matchedCity) payload.preferredCity = matchedCity;
    if (initialMaxFee) {
      const fee = parseInt(initialMaxFee, 10);
      if (!Number.isNaN(fee) && fee > 0) payload.maxAnnualFee = fee;
    }

    fetch("/api/predictor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data: unknown = await res.json();
        if (!active) return;
        if (!res.ok) {
          const errData = data as { error?: string };
          setError(errData.error ?? "Something went wrong. Please try again.");
        } else {
          setResult(data as PredictorResult);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (active) setError("Network error. Please check your connection and try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    shouldAutoRun,
    initialRankNum,
    initialBranchesKey,
    initialPriority,
    initialCategory,
    initialQuota,
    initialSeatPool,
    matchedCity,
    initialMaxFee,
  ]);

  const allRecommendations = useMemo(() => {
    if (!result) return [];
    return [
      ...result.recommendations.safe,
      ...result.recommendations.target,
      ...result.recommendations.dream,
    ];
  }, [result]);

  const visibleRecommendations = useMemo(() => {
    if (!result) return [];
    if (bandFilter === "SAFE") return result.recommendations.safe;
    if (bandFilter === "TARGET") return result.recommendations.target;
    if (bandFilter === "DREAM") return result.recommendations.dream;
    return allRecommendations;
  }, [result, bandFilter, allRecommendations]);

  const activeRec =
    visibleRecommendations.find((r) => r.programmeId === activeProgramId) ??
    visibleRecommendations[0] ??
    null;

  const handleToggleSave = async (programId: string) => {
    if (!session?.user) {
      router.push("/login");
      return;
    }

    const isSaved = savedIds.includes(programId);
    savedOverridesRef.current.set(programId, !isSaved);
    setSavingIds((prev) => (prev.includes(programId) ? prev : [...prev, programId]));

    if (isSaved) {
      setSavedIds((prev) => prev.filter((id) => id !== programId));
      try {
        const res = await fetch("/api/saved-routes", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ programId }),
        });
        if (!res.ok) throw new Error("Unable to remove saved route.");
      } catch (err) {
        console.error(err);
        savedOverridesRef.current.set(programId, true);
        setSavedIds((prev) => (prev.includes(programId) ? prev : [...prev, programId]));
      } finally {
        setSavingIds((prev) => prev.filter((id) => id !== programId));
      }
    } else {
      setSavedIds((prev) => (prev.includes(programId) ? prev : [...prev, programId]));
      try {
        const res = await fetch("/api/saved-routes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ programId }),
        });
        if (!res.ok) throw new Error("Unable to save route.");
      } catch (err) {
        console.error(err);
        savedOverridesRef.current.set(programId, false);
        setSavedIds((prev) => prev.filter((id) => id !== programId));
      } finally {
        setSavingIds((prev) => prev.filter((id) => id !== programId));
      }
    }
  };

  const toggleSelect = (rec: Recommendation) => {
    setSelectedRoutes((prev) => {
      const exists = prev.some((r) => r.programmeId === rec.programmeId);
      if (exists) {
        setSelectionWarning(null);
        return prev.filter((r) => r.programmeId !== rec.programmeId);
      }
      if (prev.length >= 3) {
        setSelectionWarning("Maximum 3 routes can be compared at once.");
        return prev;
      }
      setSelectionWarning(null);
      return [...prev, rec];
    });
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSelectedRoutes([]);
    setSelectionWarning(null);
    setBandFilter("ALL");
    setActiveProgramId(null);

    const rankNum = parseInt(rank, 10);
    if (!rank || Number.isNaN(rankNum) || rankNum <= 0) {
      setError("Please enter a valid positive rank.");
      return;
    }
    if (!pref1) {
      setError("Please select at least one branch preference.");
      return;
    }

    const preferredBranches = [pref1, pref2, pref3].filter(Boolean);
    const body: Record<string, unknown> = {
      rank: rankNum,
      preferredBranches,
      priority,
      category,
      quota,
      seatPool,
    };
    if (city) body.preferredCity = city;
    if (maxFee) {
      const fee = parseInt(maxFee, 10);
      if (!Number.isNaN(fee) && fee > 0) body.maxAnnualFee = fee;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/predictor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const errData = data as { error?: string };
        setError(errData.error ?? "Something went wrong. Please try again.");
      } else {
        setResult(data as PredictorResult);
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  const compareParams = new URLSearchParams({
    programs: selectedRoutes.map((r) => r.programmeId).join(","),
    rank,
    branches: [pref1, pref2, pref3].filter(Boolean).join(","),
    priority,
    category,
    quota,
    seatPool,
  });
  if (city) compareParams.set("city", city);
  if (maxFee) compareParams.set("maxFee", maxFee);

  const inputCls =
    "w-full bg-surface border border-border rounded-[9px] px-3.5 py-2.5 text-[13px] text-ink placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors";
  const labelCls = "block text-[11px] font-semibold text-ink mb-1.5";
  const activePriorityLabel =
    PRIORITY_OPTIONS.find((p) => p.value === priority)?.label ?? priority;
  const rankDisplay =
    rank && !Number.isNaN(Number(rank))
      ? Number(rank).toLocaleString("en-IN")
      : rank;

  // ── Results View (Figma 04) ─────────────────────────────────────────────────
  if (result) {
    const activeSourceUrl =
      activeRec?.sourceUrl && isSafeHttpUrl(activeRec.sourceUrl)
        ? activeRec.sourceUrl
        : null;

    return (
      <>
        <PageIntroBand
          eyebrow="MATCH / YOUR ROUTES"
          title="Your rank. Your options."
          subtitle="Compare historical admission bands and see exactly what contributes to each match score."
        />

        <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10">
          {/* Top Summary + Edit Profile */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p className="data-label text-[10px] sm:text-[11px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
              {rankDisplay} · {CATEGORY_LABELS[category] ?? category} ·{" "}
              {QUOTA_LABELS[quota] ?? quota} ·{" "}
              {SEAT_POOL_LABELS[seatPool] ?? seatPool}
            </p>
            <button
              type="button"
              onClick={() => setResult(null)}
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-ink text-[12px] font-semibold transition-colors"
            >
              Edit profile
            </button>
          </div>

          {/* Pool Notice (exact required copy) */}
          <p className="text-[12px] text-muted mb-4">
            {result.poolNotice ??
              "Based on MP-domicile, Open-pool cutoffs only. Ranks are treated as common (CRL) ranks until verified against the official source."}
          </p>

          {/* Band filter pills */}
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {(
              [
                { key: "ALL", label: `All routes (${result.counts.total})` },
                { key: "SAFE", label: `Safe (${result.counts.safe})` },
                { key: "TARGET", label: `Target (${result.counts.target})` },
                { key: "DREAM", label: `Dream (${result.counts.dream})` },
              ] as const
            ).map((tab) => {
              const active = bandFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setBandFilter(tab.key)}
                  className={`relative px-3 py-1.5 rounded-[8px] text-[12px] font-semibold transition-colors border ${
                    active
                      ? "text-ink border-[#93C597]"
                      : "bg-tint/70 text-muted border-transparent hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="cp-predictor-band-pill"
                      aria-hidden="true"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-[7px] bg-mint"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {selectionWarning && (
            <div className="bg-target-bg/60 border border-[#E6C29B] rounded-[12px] px-4 py-2.5 mb-5">
              <p className="text-[12px] font-medium text-target">{selectionWarning}</p>
            </div>
          )}

          {visibleRecommendations.length === 0 ? (
            <div className="bg-surface border border-border rounded-[16px] p-10 text-center">
              <p className="text-sm font-medium text-ink">
                No programmes matched this filter.
              </p>
              <button
                type="button"
                onClick={() =>
                  bandFilter !== "ALL" ? setBandFilter("ALL") : setResult(null)
                }
                className="mt-3 data-label text-xs font-mono text-primary underline underline-offset-2"
              >
                {bandFilter !== "ALL" ? "Show all routes" : "Adjust profile"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
              {/* Left Match Cards */}
              <div className="flex flex-col gap-4 min-w-0">
                {visibleRecommendations.map((rec, idx) => {
                  const band = BAND_CONFIG[rec.chanceBand];
                  const isActive = activeRec?.programmeId === rec.programmeId;
                  const isCompared = selectedRoutes.some(
                    (r) => r.programmeId === rec.programmeId
                  );
                  const isSaved = session?.user
                    ? savedIds.includes(rec.programmeId)
                    : false;
                  const isSaving = savingIds.includes(rec.programmeId);
                  const confBadge = rec.sourceConfidence
                    ? CONFIDENCE_BADGE_MAP[rec.sourceConfidence]
                    : null;

                  return (
                    <motion.article
                      key={rec.programmeId}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(idx, 6) * 0.035,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onClick={() => setActiveProgramId(rec.programmeId)}
                      className={`bg-surface rounded-[16px] border p-5 cursor-pointer transition-all duration-200 ${
                        isActive
                          ? "border-primary ring-1 ring-primary/20 shadow-[0_10px_26px_-20px_rgba(16,46,39,0.28)]"
                          : "border-border hover:border-border-strong hover:-translate-y-0.5"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] border data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] ${band.bgClass} ${band.textClass} ${band.borderClass}`}
                        >
                          {band.label}
                        </span>

                        {confBadge ? (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-[6px] data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] ${confBadge.className}`}
                          >
                            {confBadge.label}
                          </span>
                        ) : (
                          <span className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted">
                            {rec.referenceYear
                              ? `${rec.referenceYear} R${rec.referenceRound ?? 1}`
                              : "SOURCE IN RECORD"}
                          </span>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-3 mt-3">
                        <div className="min-w-0">
                          <h2 className="display-heading text-[22px] leading-tight tracking-[-0.02em] text-ink">
                            <Link
                              href={`/colleges/${rec.college.slug}`}
                              onClick={(e) => e.stopPropagation()}
                              className="hover:text-primary transition-colors"
                            >
                              {rec.college.name}
                            </Link>
                          </h2>
                          <p className="text-[12px] text-muted mt-0.5">
                            {rec.branchCode} · {rec.college.city} ·{" "}
                            {TYPE_LABELS[rec.college.type] ?? rec.college.type}
                          </p>
                        </div>
                        <span className="data-label text-[14px] font-mono font-medium text-ink shrink-0 tabular-nums">
                          {rec.finalScore}
                          <span className="text-muted text-[11px]">/100</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-4 pt-3.5 border-t border-border/70">
                        <div>
                          <p className="data-label text-[18px] font-mono font-medium text-ink leading-tight tabular-nums">
                            {rec.annualFee !== null
                              ? formatFee(rec.annualFee)
                              : "—"}
                          </p>
                          <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-0.5">
                            Annual tuition
                          </p>
                        </div>
                        <div>
                          <p className="data-label text-[18px] font-mono font-medium text-ink leading-tight tabular-nums">
                            {rec.averagePackage !== null
                              ? `₹${rec.averagePackage.toFixed(1)}L`
                              : "—"}
                          </p>
                          <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-0.5">
                            Avg / median
                          </p>
                        </div>
                        <div className="hidden sm:block">
                          <p className="data-label text-[18px] font-mono font-medium text-ink leading-tight tabular-nums">
                            {rec.closingRank.toLocaleString("en-IN")}
                          </p>
                          <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-0.5">
                            {rec.referenceYear
                              ? `${rec.referenceYear} R${rec.referenceRound ?? 1} closing`
                              : "Closing rank"}
                          </p>
                        </div>
                      </div>

                      <p className="text-[12px] text-muted mt-3">
                        {BAND_NOTE[rec.chanceBand]}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 mt-4">
                        <button
                          type="button"
                          disabled={isSaving}
                          aria-pressed={isSaved}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleSave(rec.programmeId);
                          }}
                          className={`inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border text-[12px] font-semibold transition-colors disabled:opacity-60 ${
                            isSaved
                              ? "bg-safe-bg border-[#93C597] text-safe"
                              : "bg-surface border-border text-ink hover:bg-tint"
                          }`}
                        >
                          {isSaving ? "Saving…" : isSaved ? "Saved" : "Save Route"}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelect(rec);
                          }}
                          className={`inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border text-[12px] font-semibold transition-colors ${
                            isCompared
                              ? "bg-mint border-[#93C597] text-ink"
                              : "bg-surface border-border text-primary hover:bg-tint"
                          }`}
                        >
                          {isCompared ? "✓ Added to Compare" : "Add to Compare"}
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </div>

              {/* Right Sticky Match Dossier */}
              {activeRec && (
                <aside className="bg-surface border border-border rounded-[16px] p-5 sm:p-6 lg:sticky lg:top-[84px]">
                  <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                    MATCH DOSSIER / {activeRec.college.name}
                  </p>

                  <p className="data-label text-[36px] sm:text-[42px] font-mono font-medium text-ink leading-none mt-3 tabular-nums">
                    {activeRec.finalScore}{" "}
                    <span className="text-muted text-[24px]">/ 100</span>
                  </p>
                  <p className="text-[12px] text-muted mt-2">
                    {activePriorityLabel} weighting · score is separate from your admission band.
                  </p>

                  <div className="flex flex-col gap-3 mt-5 pt-4 border-t border-border/70">
                    <ScoreBar
                      label="Rank fit"
                      value={activeRec.scoreBreakdown.cutoffFit}
                      max={activeRec.scoreWeights.cutoffFit}
                    />
                    <ScoreBar
                      label="Branch fit"
                      value={activeRec.scoreBreakdown.branchFit}
                      max={activeRec.scoreWeights.branchFit}
                    />
                    <ScoreBar
                      label="Fee fit"
                      value={activeRec.scoreBreakdown.budgetFit}
                      max={activeRec.scoreWeights.budgetFit}
                    />
                    <ScoreBar
                      label="City fit"
                      value={activeRec.scoreBreakdown.locationFit}
                      max={activeRec.scoreWeights.locationFit}
                    />
                    <ScoreBar
                      label="Placement ROI"
                      value={activeRec.scoreBreakdown.placementFit}
                      max={activeRec.scoreWeights.placementFit}
                    />
                  </div>

                  {activeRec.reasons.length > 0 && (
                    <ul className="mt-5 pt-4 border-t border-border/70 space-y-1.5">
                      {activeRec.reasons.map((reason, i) => (
                        <li
                          key={i}
                          className="text-[12px] text-muted flex items-start gap-1.5"
                        >
                          <span className="text-primary font-semibold shrink-0">✓</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {activeRec.warnings.length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {activeRec.warnings.map((w, i) => (
                        <li
                          key={i}
                          className="text-[12px] text-target flex items-start gap-1.5"
                        >
                          <span className="shrink-0">!</span>
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-5 pt-4 border-t border-border/70">
                    {activeRec.sourceConfidence && (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-[6px] data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] ${
                          CONFIDENCE_BADGE_MAP[activeRec.sourceConfidence]
                            ?.className ?? "bg-tint text-muted"
                        }`}
                      >
                        {CONFIDENCE_BADGE_MAP[activeRec.sourceConfidence]?.label ??
                          activeRec.sourceConfidence}
                      </span>
                    )}
                    <p className="text-[12px] text-muted mt-2 leading-relaxed">
                      Historical reference: DTE MP{" "}
                      {activeRec.referenceYear ?? "—"} Round{" "}
                      {activeRec.referenceRound ?? 1}{" "}
                      {RANK_TYPE_LABELS[activeRec.rankType] ?? activeRec.rankType}
                      . Closing rank:{" "}
                      <strong className="text-ink font-mono">
                        {activeRec.closingRank.toLocaleString("en-IN")}
                      </strong>
                      .
                    </p>

                    {activeSourceUrl && (
                      <a
                        href={activeSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center mt-3 px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
                      >
                        View source ↗
                      </a>
                    )}
                  </div>
                </aside>
              )}
            </div>
          )}

          {/* Compare Tray */}
          <div className="mt-8 bg-tint border border-border rounded-[16px] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                COMPARE TRAY
              </p>
              <p className="text-[13px] text-muted mt-0.5">
                {selectedRoutes.length === 0
                  ? "Select 2–3 options from your matches or saved list."
                  : `${selectedRoutes.length} route${selectedRoutes.length !== 1 ? "s" : ""} selected: ${selectedRoutes.map((r) => `${r.college.name} (${r.branchCode})`).join(", ")}`}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {selectedRoutes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRoutes([]);
                    setSelectionWarning(null);
                  }}
                  className="text-[12px] font-semibold text-muted hover:text-ink transition-colors"
                >
                  Clear
                </button>
              )}
              {selectedRoutes.length >= 2 ? (
                <Link
                  href={`/compare?${compareParams.toString()}`}
                  prefetch={false}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[12px] font-semibold transition-colors whitespace-nowrap"
                >
                  Compare Selected Routes
                </Link>
              ) : (
                <span className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-surface border border-border text-muted text-[12px] font-semibold whitespace-nowrap">
                  Select {2 - selectedRoutes.length} more
                </span>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }

  // ── Setup View (Figma 03) ───────────────────────────────────────────────────
  return (
    <>
      <PageIntroBand
        eyebrow="MATCH / YOUR PROFILE"
        title="Find routes that fit."
        subtitle="Start with your JEE Main rank, then tell us what matters most to you."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10">
        {error && (
          <div
            role="alert"
            className="bg-target-bg/70 border border-[#E6C29B] rounded-[12px] px-4 py-3 mb-6"
          >
            <p className="text-[13px] font-medium text-target">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
          {/* Left 3-Card Setup Form */}
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
            {/* 01 / ELIGIBILITY */}
            <section className="bg-surface border border-border rounded-[16px] p-5 sm:p-6">
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                01 / ELIGIBILITY
              </p>
              <h2 className="display-heading text-[24px] tracking-[-0.02em] text-ink mt-1">
                Rank and seat pool
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5">
                <div>
                  <label htmlFor="pred-rank" className={labelCls}>
                    JEE Main rank (CRL)
                  </label>
                  <input
                    id="pred-rank"
                    type="number"
                    min="1"
                    placeholder="e.g. 48240"
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    className={`${inputCls} font-mono`}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="pred-category" className={labelCls}>
                    Category
                  </label>
                  <select
                    id="pred-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Category)}
                    className={inputCls}
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pred-quota" className={labelCls}>
                    Domicile quota
                  </label>
                  <select
                    id="pred-quota"
                    value={quota}
                    onChange={(e) => setQuota(e.target.value as DomicileQuota)}
                    className={inputCls}
                  >
                    {QUOTA_OPTIONS.map((q) => (
                      <option key={q.value} value={q.value}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pred-seat-pool" className={labelCls}>
                    Seat pool
                  </label>
                  <select
                    id="pred-seat-pool"
                    value={seatPool}
                    onChange={(e) => setSeatPool(e.target.value as SeatPool)}
                    className={inputCls}
                  >
                    {SEAT_POOL_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-[12px] text-muted mt-4">
                This profile evaluates {QUOTA_LABELS[quota] ?? quota} ·{" "}
                {SEAT_POOL_LABELS[seatPool] ?? seatPool} only. Other quotas and pools stay separate.
              </p>
            </section>

            {/* 02 / BRANCHES & BUDGET */}
            <section className="bg-surface border border-border rounded-[16px] p-5 sm:p-6">
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                02 / BRANCHES &amp; BUDGET
              </p>
              <h2 className="display-heading text-[24px] tracking-[-0.02em] text-ink mt-1">
                What would you like to study?
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
                <div>
                  <label htmlFor="pred-pref1" className={labelCls}>
                    Branch 1
                  </label>
                  <select
                    id="pred-pref1"
                    value={pref1}
                    onChange={(e) => setPref1(e.target.value)}
                    className={inputCls}
                    required
                  >
                    <option value="">Select branch</option>
                    {branchesFor(pref1, [pref2, pref3]).map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pred-pref2" className={labelCls}>
                    Branch 2 (optional)
                  </label>
                  <select
                    id="pred-pref2"
                    value={pref2}
                    onChange={(e) => setPref2(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select branch</option>
                    {branchesFor(pref2, [pref1, pref3]).map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pred-pref3" className={labelCls}>
                    Branch 3 (optional)
                  </label>
                  <select
                    id="pred-pref3"
                    value={pref3}
                    onChange={(e) => setPref3(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select branch</option>
                    {branchesFor(pref3, [pref1, pref2]).map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div>
                  <label htmlFor="pred-city" className={labelCls}>
                    Preferred city
                  </label>
                  <select
                    id="pred-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Any city</option>
                    {availableCities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="pred-max-fee" className={labelCls}>
                    Max annual fee
                  </label>
                  <input
                    id="pred-max-fee"
                    type="number"
                    min="1"
                    placeholder="Optional"
                    value={maxFee}
                    onChange={(e) => setMaxFee(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </section>

            {/* 03 / YOUR PRIORITY */}
            <section className="bg-surface border border-border rounded-[16px] p-5 sm:p-6">
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                03 / YOUR PRIORITY
              </p>
              <h2 className="display-heading text-[24px] tracking-[-0.02em] text-ink mt-1">
                What matters most?
              </h2>

              <div className="flex flex-wrap gap-2 mt-4">
                {PRIORITY_OPTIONS.map((opt) => {
                  const active = priority === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPriority(opt.value)}
                      className={`px-3.5 py-2 rounded-[8px] text-[12px] font-semibold transition-colors border ${
                        active
                          ? "bg-mint text-ink border-[#93C597]"
                          : "bg-tint/70 text-muted border-transparent hover:text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <p className="text-[12px] text-muted mt-3">
                Priority changes how the score is weighted. It does not change the historical admission band.
              </p>

              <div className="mt-5">
                <button
                  id="pred-submit"
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Finding matches…" : "See my matches →"}
                </button>
              </div>
            </section>
          </form>

          {/* Right Explainer Panel */}
          <aside className="bg-tint border border-border rounded-[16px] p-5 sm:p-6 lg:sticky lg:top-[84px]">
            <h2 className="display-heading text-[22px] tracking-[-0.02em] text-ink">
              What you&apos;ll get
            </h2>

            <div className="mt-5 pt-4 border-t border-border space-y-4">
              <div>
                <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                  Safe / Target / Dream
                </p>
                <p className="text-[13px] text-muted leading-relaxed mt-1">
                  Historical reach, not an admission guarantee.
                </p>
              </div>

              <div className="pt-4 border-t border-border">
                <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                  Match score / 100
                </p>
                <p className="text-[13px] text-muted leading-relaxed mt-1">
                  A clear breakdown of what fits your preferences.
                </p>
              </div>

              <div className="pt-4 border-t border-border">
                <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                  Separate data trust
                </p>
                <p className="text-[13px] text-muted leading-relaxed mt-1">
                  Verification labels and source links where available.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
