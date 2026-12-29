"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import type { Category, DomicileQuota, SeatPool } from "@prisma/client";
import ScoreBar from "@/components/ui/ScoreBar";
import { formatFee, isSafeHttpUrl } from "@/lib/formatters";
import {
  BAND_CONFIG,
  BRANCH_OPTIONS,
  CATEGORY_OPTIONS,
  CONFIDENCE_BADGE_MAP,
  PRIORITY_OPTIONS,
  QUOTA_OPTIONS,
  RANK_TYPE_LABELS,
  SEAT_POOL_OPTIONS,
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

const BAND_DESCRIPTIONS: Record<ChanceBand, string> = {
  SAFE: "Your rank is well within the closing rank — high admission likelihood.",
  TARGET: "Your rank is near the closing rank — realistic with a good overall application.",
  DREAM: "Your rank is above the closing rank — these are reach programmes.",
};

function branchesFor(current: string, others: string[]) {
  return BRANCH_OPTIONS.filter(
    (b) => b.value === current || !others.includes(b.value)
  );
}

// ── Recommendation card ───────────────────────────────────────────────────────

function RecommendationCard({
  rec,
  isSelected,
  onToggle,
  isSaved,
  isSaving,
  onToggleSave,
}: {
  rec: Recommendation;
  isSelected: boolean;
  onToggle: () => void;
  isSaved: boolean;
  isSaving: boolean;
  onToggleSave: () => void;
}) {
  const band = BAND_CONFIG[rec.chanceBand];

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 sm:p-6 shadow-sm">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-border/50">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span
              className={`data-label text-[9px] font-mono font-bold tracking-widest px-2 py-0.5 rounded border uppercase ${band.textClass} ${band.bgClass} ${band.borderClass}`}
            >
              {band.label}
            </span>
            {rec.sourceConfidence && (
              <span
                className={`data-label text-[9px] font-mono font-semibold tracking-wider px-2 py-0.5 rounded border uppercase ${
                  CONFIDENCE_BADGE_MAP[rec.sourceConfidence]?.className ??
                  "text-muted bg-border/30 border-border"
                }`}
              >
                {CONFIDENCE_BADGE_MAP[rec.sourceConfidence]?.label ??
                  rec.sourceConfidence}
              </span>
            )}
            <span className="data-label text-[9px] font-mono text-muted px-2 py-0.5 rounded border border-border/60 bg-paper uppercase">
              {rec.referenceYear
                ? `${rec.referenceYear} R${rec.referenceRound ?? 1}`
                : "Ref"}{" "}
              · {RANK_TYPE_LABELS[rec.rankType] ?? rec.rankType}
            </span>
            {isSafeHttpUrl(rec.sourceUrl) && (
              <a
                href={rec.sourceUrl!}
                target="_blank"
                rel="noopener noreferrer"
                className="data-label text-[9px] font-mono text-primary hover:underline"
              >
                Source PDF ↗
              </a>
            )}
          </div>
          <Link
            href={`/colleges/${rec.college.slug}`}
            className="text-base font-semibold text-ink hover:text-primary transition-colors leading-tight"
          >
            {rec.college.name}
          </Link>
          <p className="data-label text-xs font-mono text-muted mt-0.5">
            {rec.programmeName} · {rec.degree}
          </p>
          <p className="data-label text-[10px] font-mono text-muted/70 mt-0.5">
            {rec.college.city}, {rec.college.state}
          </p>
        </div>

        {/* Metrics column */}
        <div className="flex flex-row sm:flex-col items-center sm:items-end gap-5 sm:gap-2 shrink-0">
          <div className="text-left sm:text-right">
            <div
              className={`data-label text-2xl font-mono font-bold leading-none ${band.textClass}`}
            >
              {rec.finalScore}
              <span className="text-muted text-sm font-normal">/100</span>
            </div>
            <div className="data-label text-[9px] font-mono text-muted uppercase tracking-wider mt-0.5">
              Match Score
            </div>
          </div>

          {rec.annualFee !== null && (
            <div className="text-left sm:text-right">
              <div className="data-label text-sm font-mono font-semibold text-ink">
                {formatFee(rec.annualFee)}
                <span className="text-muted text-xs font-normal"> /yr</span>
              </div>
              <div className="data-label text-[9px] font-mono text-muted uppercase tracking-wider">
                Annual Fee
              </div>
            </div>
          )}

          {rec.averagePackage !== null && (
            <div className="text-left sm:text-right">
              <div className="data-label text-sm font-mono font-semibold text-safe">
                ₹{rec.averagePackage.toFixed(1)}L
              </div>
              <div className="data-label text-[9px] font-mono text-muted uppercase tracking-wider">
                Avg / Median Pkg
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Score breakdown */}
      <div className="py-4 border-b border-border/40">
        <span className="data-label text-[9px] font-mono font-semibold uppercase tracking-widest text-muted block mb-3">
          Score Breakdown
        </span>
        <div className="flex flex-col gap-1.5">
          <ScoreBar
            label="Cutoff"
            value={rec.scoreBreakdown.cutoffFit}
            max={rec.scoreWeights.cutoffFit}
          />
          <ScoreBar
            label="Branch"
            value={rec.scoreBreakdown.branchFit}
            max={rec.scoreWeights.branchFit}
          />
          <ScoreBar
            label="Budget"
            value={rec.scoreBreakdown.budgetFit}
            max={rec.scoreWeights.budgetFit}
          />
          <ScoreBar
            label="Location"
            value={rec.scoreBreakdown.locationFit}
            max={rec.scoreWeights.locationFit}
          />
          <ScoreBar
            label="Placement"
            value={rec.scoreBreakdown.placementFit}
            max={rec.scoreWeights.placementFit}
          />
        </div>
      </div>

      {/* Reasons */}
      {rec.reasons.length > 0 && (
        <div className="py-3 border-b border-border/40">
          <ul className="flex flex-col gap-1">
            {rec.reasons.map((reason, i) => (
              <li
                key={i}
                className="data-label text-[10px] font-mono text-muted flex items-start gap-1.5"
              >
                <span className="text-safe shrink-0 mt-px">✓</span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Warnings */}
      {rec.warnings.length > 0 && (
        <div className="py-3 border-b border-border/40">
          <ul className="flex flex-col gap-1">
            {rec.warnings.map((warning, i) => (
              <li
                key={i}
                className="data-label text-[10px] font-mono text-warning flex items-start gap-1.5"
              >
                <span className="shrink-0 mt-px">⚠</span>
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Action buttons */}
      <div className="pt-4 flex items-center gap-3">
        <button
          type="button"
          onClick={onToggle}
          className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-wider rounded-full border transition-all ${
            isSelected
              ? "bg-warning/10 border-warning text-warning hover:bg-warning/20"
              : "bg-surface border-border text-ink hover:bg-border/10"
          }`}
        >
          {isSelected ? "Remove" : "Add to Compare"}
        </button>

        <button
          type="button"
          onClick={onToggleSave}
          disabled={isSaving}
          className={`group inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold uppercase tracking-wider rounded-full border transition-all ${
            isSaved
              ? "bg-primary/10 border-primary/40 text-primary hover:bg-primary/20"
              : "bg-surface border-border text-muted hover:text-ink hover:bg-border/10"
          }`}
        >
          {isSaved ? (
            <>
              <span className="group-hover:hidden">Saved</span>
              <span className="hidden group-hover:inline">Remove</span>
            </>
          ) : (
            "Save Route"
          )}
        </button>
      </div>
    </div>
  );
}

// ── Band section ──────────────────────────────────────────────────────────────

function BandSection({
  band,
  recommendations,
  selectedRoutes,
  onToggleSelect,
  savedIds,
  savingIds,
  onToggleSave,
}: {
  band: ChanceBand;
  recommendations: Recommendation[];
  selectedRoutes: Recommendation[];
  onToggleSelect: (rec: Recommendation) => void;
  savedIds: string[];
  savingIds: string[];
  onToggleSave: (programId: string) => void;
}) {
  if (recommendations.length === 0) return null;
  const cfg = BAND_CONFIG[band];

  return (
    <div className="mb-10">
      <div className="flex items-center gap-3 mb-5">
        <span
          className={`data-label text-xs font-mono font-bold tracking-widest px-3 py-1 rounded-full border uppercase ${cfg.textClass} ${cfg.bgClass} ${cfg.borderClass}`}
        >
          {cfg.label}
        </span>
        <span className="data-label text-[10px] font-mono text-muted">
          {recommendations.length}{" "}
          {recommendations.length === 1 ? "option" : "options"} ·{" "}
          {BAND_DESCRIPTIONS[band]}
        </span>
      </div>
      <div className="flex flex-col gap-4">
        {recommendations.map((rec) => (
          <RecommendationCard
            key={rec.programmeId}
            rec={rec}
            isSelected={selectedRoutes.some((r) => r.programmeId === rec.programmeId)}
            onToggle={() => onToggleSelect(rec)}
            isSaved={savedIds.includes(rec.programmeId)}
            isSaving={savingIds.includes(rec.programmeId)}
            onToggleSave={() => onToggleSave(rec.programmeId)}
          />
        ))}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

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

  // Form state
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

  // Request state
  const [loading, setLoading] = useState(shouldAutoRun);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictorResult | null>(null);

  // Compare state
  const [selectedRoutes, setSelectedRoutes] = useState<Recommendation[]>([]);
  const [selectionWarning, setSelectionWarning] = useState<string | null>(null);

  useEffect(() => {
    savedOverridesRef.current.clear();
  }, [session?.user?.id]);

  useEffect(() => {
    if (status === "loading" || !session?.user?.id) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    fetch("/api/saved-routes", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Unable to fetch saved routes.");
        return res.json();
      })
      .then((data) => {
        if (active && Array.isArray(data)) {
          const merged = new Set<string>(
            data.map((item: { programId: string }) => item.programId)
          );
          for (const [id, wantSaved] of savedOverridesRef.current.entries()) {
            if (wantSaved) merged.add(id);
            else merged.delete(id);
          }
          setSavedIds([...merged]);
        }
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

  // Auto-run predictor when navigated back from /compare with complete URL query params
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
        if (active) {
          setError("Network error. Please check your connection and try again.");
        }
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

  const handleToggleSave = async (programId: string) => {
    if (!session?.user) {
      router.push("/login");
      return;
    }

    const isSaved = savedIds.includes(programId);
    savedOverridesRef.current.set(programId, !isSaved);
    setSavingIds((prev) =>
      prev.includes(programId) ? prev : [...prev, programId]
    );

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
        setSavedIds((prev) =>
          prev.includes(programId) ? prev : [...prev, programId]
        );
      } finally {
        setSavingIds((prev) => prev.filter((id) => id !== programId));
      }
    } else {
      setSavedIds((prev) =>
        prev.includes(programId) ? prev : [...prev, programId]
      );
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
      } else {
        if (prev.length >= 3) {
          setSelectionWarning("Maximum 3 routes can be compared at once.");
          return prev;
        }
        setSelectionWarning(null);
        return [...prev, rec];
      }
    });
  };

  const inputCls =
    "w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-sm text-ink placeholder:text-muted/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50 transition-colors";
  const labelCls =
    "data-label text-[10px] font-mono font-semibold uppercase tracking-wider text-muted block mb-1.5";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSelectedRoutes([]);
    setSelectionWarning(null);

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

  return (
    <div>
      {/* ── Form ── */}
      <form onSubmit={handleSubmit} noValidate>
        <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

            {/* Rank */}
            <div>
              <label htmlFor="pred-rank" className={labelCls}>
                JEE Main Rank *
              </label>
              <input
                id="pred-rank"
                type="number"
                min={1}
                step={1}
                placeholder="e.g. 45000"
                value={rank}
                onChange={(e) => setRank(e.target.value)}
                className={inputCls}
                required
              />
              <p className="data-label text-[10px] font-mono text-muted/80 mt-1.5 leading-relaxed">
                {category === "GENERAL"
                  ? "Enter your JEE Main Common Rank List (CRL) rank."
                  : "Enter CRL unless your official cutoff card indicates Category Rank; each match badges its exact RankType."}
              </p>
            </div>

            {/* Category */}
            <div>
              <label htmlFor="pred-category" className={labelCls}>
                Counselling Category
              </label>
              <select
                id="pred-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={inputCls}
              >
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Branch preferences */}
            <div className="sm:col-span-2">
              <span className={labelCls}>Branch Preferences</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Pref 1 */}
                <div>
                  <label
                    htmlFor="pred-pref1"
                    className="data-label text-[9px] font-mono text-muted uppercase tracking-wider block mb-1"
                  >
                    Preference 1 *
                  </label>
                  <select
                    id="pred-pref1"
                    value={pref1}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPref1(v);
                      if (v && v === pref2) setPref2("");
                      if (v && v === pref3) setPref3("");
                    }}
                    className={inputCls}
                    required
                  >
                    <option value="">— Select —</option>
                    {branchesFor(pref1, [pref2, pref3]).map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pref 2 */}
                <div>
                  <label
                    htmlFor="pred-pref2"
                    className="data-label text-[9px] font-mono text-muted uppercase tracking-wider block mb-1"
                  >
                    Preference 2
                  </label>
                  <select
                    id="pred-pref2"
                    value={pref2}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPref2(v);
                      if (v && v === pref3) setPref3("");
                    }}
                    className={inputCls}
                  >
                    <option value="">— None —</option>
                    {branchesFor(pref2, [pref1, pref3]).map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pref 3 */}
                <div>
                  <label
                    htmlFor="pred-pref3"
                    className="data-label text-[9px] font-mono text-muted uppercase tracking-wider block mb-1"
                  >
                    Preference 3
                  </label>
                  <select
                    id="pred-pref3"
                    value={pref3}
                    onChange={(e) => setPref3(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">— None —</option>
                    {branchesFor(pref3, [pref1, pref2]).map((b) => (
                      <option key={b.value} value={b.value}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* City */}
            <div>
              <label htmlFor="pred-city" className={labelCls}>
                Preferred City
              </label>
              <select
                id="pred-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputCls}
              >
                <option value="">Any City</option>
                {availableCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Max annual fee */}
            <div>
              <label htmlFor="pred-fee" className={labelCls}>
                Max Annual Fee (₹) — Optional
              </label>
              <input
                id="pred-fee"
                type="number"
                min={1}
                step={1000}
                placeholder="e.g. 150000"
                value={maxFee}
                onChange={(e) => setMaxFee(e.target.value)}
                className={inputCls}
              />
            </div>

            {/* Domicile Quota & Seat Pool */}
            <div>
              <label htmlFor="pred-quota" className={labelCls}>
                Domicile Quota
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
              <label htmlFor="pred-pool" className={labelCls}>
                Seat Pool
              </label>
              <select
                id="pred-pool"
                value={seatPool}
                onChange={(e) => setSeatPool(e.target.value as SeatPool)}
                className={inputCls}
              >
                {SEAT_POOL_OPTIONS.map((pool) => (
                  <option key={pool.value} value={pool.value}>
                    {pool.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority */}
            <div className="sm:col-span-2">
              <label htmlFor="pred-priority" className={labelCls}>
                Priority
              </label>
              <select
                id="pred-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className={inputCls}
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Submit */}
          <div className="mt-6 pt-5 border-t border-border/50">
            <button
              id="pred-submit"
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-7 py-3 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/90 rounded-full transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? "Calculating…" : "Generate My Route"}
            </button>
          </div>
        </div>
      </form>

      {/* ── Error state ── */}
      {error && (
        <div className="bg-warning/5 border border-warning/20 rounded-xl px-5 py-4 mb-6">
          <p className="data-label text-xs font-mono text-warning">{error}</p>
        </div>
      )}

      {/* ── Loading state ── */}
      {loading && (
        <div className="bg-surface border border-border rounded-xl px-5 py-10 text-center mb-6">
          <p className="data-label text-xs font-mono text-muted">
            Calculating your counselling route…
          </p>
        </div>
      )}

      {/* ── Results ── */}
      {result && !loading && (
        <div className="pb-24">
          {/* Notice banner */}
          <div className="flex items-start gap-2.5 bg-border/30 border border-border rounded-lg px-4 py-3 mb-6">
            <span className="text-muted shrink-0 mt-px">⚠</span>
            <div className="space-y-1">
              <p className="data-label text-[10px] sm:text-xs font-mono text-muted leading-relaxed">
                {result.notice}
              </p>
              <p className="data-label text-[10px] sm:text-xs font-mono text-muted leading-relaxed">
                {result.poolNotice ??
                  "Based on MP-domicile, Open-pool cutoffs only. Ranks are treated as common (CRL) ranks until verified against the official source."}
              </p>
            </div>
          </div>

          {/* Counts */}
          <div className="grid grid-cols-3 gap-3 mb-8">
            {(
              [
                { key: "safe" as const, band: "SAFE" as ChanceBand },
                { key: "target" as const, band: "TARGET" as ChanceBand },
                { key: "dream" as const, band: "DREAM" as ChanceBand },
              ] as const
            ).map(({ key, band }) => {
              const cfg = BAND_CONFIG[band];
              return (
                <div
                  key={key}
                  className={`bg-surface border rounded-xl px-4 py-3 text-center ${cfg.borderClass}`}
                >
                  <div
                    className={`data-label text-2xl font-mono font-bold ${cfg.textClass}`}
                  >
                    {result.counts[key]}
                  </div>
                  <div className="data-label text-[9px] font-mono text-muted uppercase tracking-wider mt-0.5">
                    {cfg.label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* No-match state */}
          {result.counts.total === 0 && (
            <div className="bg-surface border border-border rounded-xl px-6 py-10 text-center">
              <p className="text-sm font-medium text-ink mb-2">
                No matching programmes found.
              </p>
              <p className="data-label text-xs font-mono text-muted max-w-sm mx-auto leading-relaxed">
                {result.category && result.category !== "GENERAL"
                  ? "No verified cutoffs matched this category and branch combination within your filters."
                  : "Try increasing your budget, selecting additional branch preferences, or choosing “Any City” for a broader search."}
              </p>
            </div>
          )}

          {/* Band sections — Safe first, then Target, then Dream */}
          {result.counts.total > 0 && (
            <>
              {selectionWarning && (
                <div className="bg-warning/5 border border-warning/20 rounded-xl px-5 py-3 mb-6">
                  <p className="data-label text-xs font-mono text-warning">
                    {selectionWarning}
                  </p>
                </div>
              )}

              <BandSection
                band="SAFE"
                recommendations={result.recommendations.safe}
                selectedRoutes={selectedRoutes}
                onToggleSelect={toggleSelect}
                savedIds={session?.user ? savedIds : []}
                savingIds={savingIds}
                onToggleSave={handleToggleSave}
              />
              <BandSection
                band="TARGET"
                recommendations={result.recommendations.target}
                selectedRoutes={selectedRoutes}
                onToggleSelect={toggleSelect}
                savedIds={session?.user ? savedIds : []}
                savingIds={savingIds}
                onToggleSave={handleToggleSave}
              />
              <BandSection
                band="DREAM"
                recommendations={result.recommendations.dream}
                selectedRoutes={selectedRoutes}
                onToggleSelect={toggleSelect}
                savedIds={session?.user ? savedIds : []}
                savingIds={savingIds}
                onToggleSave={handleToggleSave}
              />
            </>
          )}

          {/* Disclaimer */}
          {result.counts.total > 0 && (
            <div className="border-t border-border/40 pt-6 mt-2">
              <p className="data-label text-[10px] font-mono text-muted/70 leading-relaxed max-w-2xl">
                Historical DTE MP counselling cutoffs are shown for planning
                guidance. Verify official current-year counselling circulars
                before locking choices. ChoicePilot does not guarantee
                admission outcomes.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Compare bottom tray ── */}
      {selectedRoutes.length >= 2 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border shadow-[0_-4px_16px_rgba(0,0,0,0.05)] px-4 py-4 sm:px-6">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
              <span className="text-sm font-semibold text-ink">
                {selectedRoutes.length} routes selected
              </span>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-1">
                {selectedRoutes.map((r) => (
                  <span
                    key={r.programmeId}
                    className="data-label text-[10px] px-2.5 py-0.5 bg-paper rounded-full border border-border text-muted"
                  >
                    {r.college.name.length > 20
                      ? r.college.name.substring(0, 17) + "..."
                      : r.college.name}{" "}
                    ({r.branchCode})
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setSelectedRoutes([]);
                  setSelectionWarning(null);
                }}
                className="text-xs font-semibold uppercase tracking-wider text-muted hover:text-ink transition-colors"
              >
                Clear
              </button>
              <Link
                href={`/compare?${compareParams.toString()}`}
                prefetch={false}
                className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/95 rounded-full transition-colors"
              >
                Compare Selected Routes
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
