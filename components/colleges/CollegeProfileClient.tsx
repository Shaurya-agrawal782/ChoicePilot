"use client";

import { useMemo, useState } from "react";
import SaveRouteButton from "@/components/SaveRouteButton";
import { formatFee, formatPackage, isSafeHttpUrl } from "@/lib/formatters";
import {
  CATEGORY_LABELS,
  CONFIDENCE_BADGE_MAP,
  QUOTA_LABELS,
  RANK_TYPE_LABELS,
  SEAT_POOL_LABELS,
  TYPE_COLORS,
  TYPE_LABELS,
} from "@/lib/constants";

export interface ProfileCutoff {
  id: string;
  year: number;
  round: number;
  category: string;
  quota: string;
  seatPool: string;
  rankType: string;
  openingRank: number | null;
  closingRank: number;
  counsellingAuthority: string;
  source: {
    id: string;
    title: string;
    url: string | null;
    confidence: string;
  } | null;
}

export interface ProfileProgram {
  id: string;
  branchCode: string;
  branchName: string;
  degree: string;
  durationYears: number;
  annualFee: number | null;
  examAccepted: string;
  averagePackage: number | null;
  highestPackage: number | null;
  placementYear: string | null;
  cutoffs: ProfileCutoff[];
}

export interface ProfileCollege {
  id: string;
  name: string;
  slug: string;
  city: string;
  state: string;
  type: string;
  affiliation: string | null;
  approvalStatus: string | null;
  officialWebsite: string | null;
  overview: string | null;
  hostelAvailable: boolean | null;
  programs: ProfileProgram[];
}

/** Interactive College & Branch detail workspace matching Figma screen 02. */
export default function CollegeProfileClient({
  college,
  savedProgramIds,
}: {
  college: ProfileCollege;
  savedProgramIds: string[];
}) {
  const savedSet = useMemo(() => new Set(savedProgramIds), [savedProgramIds]);
  const [selectedProgramId, setSelectedProgramId] = useState(
    college.programs[0]?.id ?? ""
  );

  const selectedProgram =
    college.programs.find((p) => p.id === selectedProgramId) ??
    college.programs[0] ??
    null;

  const yearRoundOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const c of selectedProgram?.cutoffs ?? []) {
      keys.add(`${c.year}-${c.round}`);
    }
    return [...keys].sort((a, b) => {
      const [ya, ra] = a.split("-").map(Number);
      const [yb, rb] = b.split("-").map(Number);
      return yb - ya || ra - rb;
    });
  }, [selectedProgram]);

  const [selectedYearRound, setSelectedYearRound] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("GENERAL");
  const [selectedQuota, setSelectedQuota] = useState<string>("MP_DOMICILE");
  const [selectedPool, setSelectedPool] = useState<string>("OPEN");

  const activeYearRound =
    yearRoundOptions.includes(selectedYearRound)
      ? selectedYearRound
      : yearRoundOptions[0] ?? "";

  const availableCategories = useMemo(() => {
    const set = new Set((selectedProgram?.cutoffs ?? []).map((c) => c.category));
    return set.size > 0 ? [...set] : ["GENERAL", "OBC", "EWS", "SC", "ST"];
  }, [selectedProgram]);

  const availableQuotas = useMemo(() => {
    const set = new Set((selectedProgram?.cutoffs ?? []).map((c) => c.quota));
    return set.size > 0 ? [...set] : ["MP_DOMICILE", "ALL_INDIA"];
  }, [selectedProgram]);

  const availablePools = useMemo(() => {
    const set = new Set((selectedProgram?.cutoffs ?? []).map((c) => c.seatPool));
    return set.size > 0 ? [...set] : ["OPEN", "FEMALE", "TFW"];
  }, [selectedProgram]);

  const activeCategory = availableCategories.includes(selectedCategory)
    ? selectedCategory
    : availableCategories[0];
  const activeQuota = availableQuotas.includes(selectedQuota)
    ? selectedQuota
    : availableQuotas[0];
  const activePool = availablePools.includes(selectedPool)
    ? selectedPool
    : availablePools[0];

  const matchedCutoffs = useMemo(() => {
    if (!selectedProgram || !activeYearRound) return [];
    const [yr, rd] = activeYearRound.split("-").map(Number);
    return selectedProgram.cutoffs.filter(
      (c) =>
        c.year === yr &&
        c.round === rd &&
        c.category === activeCategory &&
        c.quota === activeQuota &&
        c.seatPool === activePool
    );
  }, [selectedProgram, activeYearRound, activeCategory, activeQuota, activePool]);

  const primaryCutoff = matchedCutoffs[0] ?? null;
  const typeColor =
    TYPE_COLORS[college.type] ?? "text-muted bg-tint border-transparent";
  const typeLabel = TYPE_LABELS[college.type] ?? college.type;
  const safeWebsite = isSafeHttpUrl(college.officialWebsite)
    ? college.officialWebsite
    : null;
  const sourceUrl =
    primaryCutoff?.source?.url && isSafeHttpUrl(primaryCutoff.source.url)
      ? primaryCutoff.source.url
      : null;

  const selectClass =
    "w-full bg-surface border border-border rounded-[9px] px-3 py-2 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-colors";
  const fieldLabelClass = "block text-[11px] font-semibold text-ink mb-1.5";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)] gap-6 items-start">
      {/* Left Sidebar: At a glance */}
      <aside className="bg-surface border border-border rounded-[16px] p-5 lg:sticky lg:top-[84px]">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] border data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] ${typeColor}`}
        >
          {typeLabel}
        </span>

        <h2 className="display-heading text-[22px] tracking-[-0.02em] text-ink mt-3">
          At a glance
        </h2>
        <p className="text-[13px] text-muted leading-relaxed mt-1.5">
          {college.overview ??
            `${typeLabel} engineering college in ${college.city}, ${college.state}.`}
        </p>

        <div className="mt-5 pt-4 border-t border-border space-y-4">
          <div>
            <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted">
              University affiliation
            </p>
            <p className="text-[13px] text-ink mt-0.5">
              {college.affiliation ?? "Verify with institute"}
            </p>
          </div>

          <div className="pt-3 border-t border-border/70">
            <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted">
              Regulatory approval
            </p>
            <p className="text-[13px] text-ink mt-0.5">
              {college.approvalStatus ?? "Verify current approval"}
            </p>
          </div>

          <div className="pt-3 border-t border-border/70">
            <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted">
              Hostel availability
            </p>
            <p className="text-[13px] text-ink mt-0.5">
              {college.hostelAvailable === true
                ? "Available"
                : college.hostelAvailable === false
                  ? "Not available"
                  : "Not confirmed"}
            </p>
          </div>

          {safeWebsite && (
            <div className="pt-2">
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
              >
                Official college site ↗
              </a>
            </div>
          )}
        </div>
      </aside>

      {/* Right Column: Programme + Historical Cutoffs */}
      <div className="flex flex-col gap-5 min-w-0">
        {!selectedProgram ? (
          <div className="bg-surface border border-border rounded-[16px] p-6">
            <p className="text-sm text-muted">
              No programme data available for this college.
            </p>
          </div>
        ) : (
          <>
            {/* B.TECH PROGRAMMES */}
            <section className="bg-surface border border-border rounded-[16px] p-5 sm:p-6">
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary mb-3">
                B.TECH PROGRAMMES
              </p>

              <label htmlFor="college-programme-select" className={fieldLabelClass}>
                Selected programme
              </label>
              <select
                id="college-programme-select"
                value={selectedProgram.id}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                className={selectClass}
              >
                {college.programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.branchName} ({p.branchCode})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-6 mt-5 pt-4 border-t border-border/70">
                <div>
                  <p className="data-label text-[22px] sm:text-[26px] font-mono font-medium text-ink leading-tight tabular-nums">
                    {selectedProgram.annualFee !== null
                      ? formatFee(selectedProgram.annualFee)
                      : "Unavailable"}
                  </p>
                  <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-1">
                    Annual tuition
                  </p>
                </div>

                <div>
                  <p className="data-label text-[22px] sm:text-[26px] font-mono font-medium text-ink leading-tight tabular-nums">
                    {selectedProgram.averagePackage !== null
                      ? formatPackage(selectedProgram.averagePackage)
                      : "Unavailable"}
                  </p>
                  <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-1">
                    Avg / median
                  </p>
                </div>
              </div>

              <p className="text-[12px] text-muted mt-4">
                Highest package:{" "}
                <strong className="font-semibold text-ink">
                  {selectedProgram.highestPackage !== null
                    ? formatPackage(selectedProgram.highestPackage)
                    : "Unavailable"}
                </strong>
                {selectedProgram.placementYear
                  ? ` · Placement year: ${selectedProgram.placementYear}`
                  : ""}
              </p>

              <div className="mt-5">
                <SaveRouteButton
                  programId={selectedProgram.id}
                  initialSaved={savedSet.has(selectedProgram.id)}
                  labelAdd={`+ Save ${selectedProgram.branchCode} to my list`}
                  labelSaved={`✓ Saved ${selectedProgram.branchCode}`}
                  variant="primary"
                />
              </div>
            </section>

            {/* HISTORICAL CUTOFFS */}
            <section className="bg-surface border border-border rounded-[16px] p-5 sm:p-6">
              <h2 className="display-heading text-[24px] tracking-[-0.02em] text-ink">
                Historical cutoffs
              </h2>
              <p className="text-[13px] text-muted mt-1">
                Only records from the same category, quota and seat pool are compared.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
                <div>
                  <label htmlFor="cutoff-year-round" className={fieldLabelClass}>
                    Year / Round
                  </label>
                  <select
                    id="cutoff-year-round"
                    value={activeYearRound}
                    onChange={(e) => setSelectedYearRound(e.target.value)}
                    className={selectClass}
                    disabled={yearRoundOptions.length === 0}
                  >
                    {yearRoundOptions.length === 0 ? (
                      <option value="">No records</option>
                    ) : (
                      yearRoundOptions.map((key) => {
                        const [yr, rd] = key.split("-");
                        return (
                          <option key={key} value={key}>
                            {yr} · Round {rd}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="cutoff-category" className={fieldLabelClass}>
                    Category
                  </label>
                  <select
                    id="cutoff-category"
                    value={activeCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className={selectClass}
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat] ?? cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cutoff-quota" className={fieldLabelClass}>
                    Quota
                  </label>
                  <select
                    id="cutoff-quota"
                    value={activeQuota}
                    onChange={(e) => setSelectedQuota(e.target.value)}
                    className={selectClass}
                  >
                    {availableQuotas.map((q) => (
                      <option key={q} value={q}>
                        {QUOTA_LABELS[q] ?? q}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cutoff-pool" className={fieldLabelClass}>
                    Seat pool
                  </label>
                  <select
                    id="cutoff-pool"
                    value={activePool}
                    onChange={(e) => setSelectedPool(e.target.value)}
                    className={selectClass}
                  >
                    {availablePools.map((pool) => (
                      <option key={pool} value={pool}>
                        {SEAT_POOL_LABELS[pool] ?? pool}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-border/70">
                <p className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-muted">
                  Closing rank / Source status
                </p>

                {primaryCutoff ? (
                  <div className="mt-2.5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <p className="data-label text-[28px] sm:text-[32px] font-mono font-medium text-ink leading-none tabular-nums">
                        {primaryCutoff.closingRank.toLocaleString("en-IN")}
                      </p>
                      <p className="text-[12px] text-muted mt-1.5">
                        {RANK_TYPE_LABELS[primaryCutoff.rankType] ??
                          primaryCutoff.rankType}
                        {primaryCutoff.openingRank
                          ? ` · Opening: ${primaryCutoff.openingRank.toLocaleString("en-IN")}`
                          : ""}
                        {` · ${primaryCutoff.counsellingAuthority} ${primaryCutoff.year} R${primaryCutoff.round}`}
                      </p>
                    </div>

                    {sourceUrl && (
                      <a
                        href={sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors whitespace-nowrap self-start sm:self-auto"
                      >
                        View source PDF ↗
                      </a>
                    )}
                  </div>
                ) : (
                  <p className="text-[13px] text-muted mt-2">
                    No exact closing rank is recorded for this category, quota and seat pool combination.
                  </p>
                )}

                {/* Confidence Legend / Active Status */}
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  {(["VERIFIED", "PARTIALLY_VERIFIED", "DEMO"] as const).map(
                    (lvl) => {
                      const badge = CONFIDENCE_BADGE_MAP[lvl];
                      const isActive =
                        (primaryCutoff?.source?.confidence ?? "") === lvl;
                      return (
                        <span
                          key={lvl}
                          className={`inline-flex items-center px-2 py-0.5 rounded-[6px] data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] ${
                            isActive
                              ? badge.className
                              : "bg-tint/60 text-muted/70"
                          }`}
                        >
                          {badge.label}
                        </span>
                      );
                    }
                  )}
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
