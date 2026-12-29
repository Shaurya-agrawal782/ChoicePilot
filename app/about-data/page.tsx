import type { Metadata } from "next";
import WorkspaceHeader from "@/components/WorkspaceHeader";

export const metadata: Metadata = {
  title: "Data Methodology — ChoicePilot",
  description:
    "How ChoicePilot ingests official DTE MP cutoffs, isolates domicile/seat pools, calibrates bands empirically, and scores fit on a normalized 100-point scale.",
};

const confidenceLabels = [
  {
    label: "Verified",
    description:
      "parsed deterministically from official DTE MP B.Tech allotment PDFs with SHA-256 digest and source URL provenance",
    className: "border-safe/20 bg-safe/8 text-safe",
  },
  {
    label: "Partially Verified",
    description: "reviewed historical record missing complete source checksums",
    className: "border-dream/20 bg-dream/8 text-dream",
  },
  {
    label: "Demo",
    description: "local development/testing placeholder outside official counselling data",
    className: "border-target/20 bg-target/8 text-target",
  },
];

export default function AboutDataPage() {
  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader backHref="/" backLabel="← Back to Home" active="about-data" />

      <div className="max-w-5xl mx-auto px-6 md:px-12 pt-16 md:pt-20">
        <span className="data-label text-[10px] sm:text-xs font-semibold tracking-widest text-muted font-mono uppercase">
          DATA METHODOLOGY
        </span>
        <h1 className="display-heading text-4xl sm:text-5xl lg:text-6xl font-normal leading-tight text-ink mt-3 max-w-3xl">
          Transparent guidance, empirically calibrated.
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed mt-5 max-w-2xl">
          ChoicePilot separates historical eligibility signals from personal preference fit, isolates counselling pools strictly, and validates band thresholds against real 2024 → 2025 admission outcomes.
        </p>
      </div>

      <div className="max-w-5xl mx-auto px-6 md:px-12 mt-12 md:mt-16 space-y-12">
        <section className="border-t border-border pt-8">
          <h2 className="display-heading text-2xl sm:text-3xl font-normal text-ink">
            Verified Dataset Provenance
          </h2>
          <div className="mt-4 space-y-3 text-sm sm:text-base text-muted leading-relaxed">
            <p>
              Core cutoff records span <strong>15 Madhya Pradesh B.Tech colleges</strong> across{" "}
              <strong>77 canonical programmes</strong> and <strong>1,835 verified cutoffs</strong>{" "}
              from official <strong>DTE MP 2024 &amp; 2025 Round 1 and Round 2</strong> JEE Main Common Merit Rank (CRL) allotment PDFs.
            </p>
            <p>
              Every row retains its official source URL, SHA-256 PDF checksum, category (General, OBC, SC, ST, EWS), quota (MP Domicile, All India), and seat pool (Open, Female, TFW). Predictor, Compare, and Saved Routes strictly isolate{" "}
              <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-border">MP_DOMICILE · OPEN</code>{" "}
              cutoffs so special pools never skew general chance bands.
            </p>
            <p>
              Institutional fee and placement coverage is audited separately from official fee circulars, Madhya Pradesh Admission &amp; Fee Regulatory Committee (AFRC) orders, institutional T&amp;P summaries, and NIRF&apos;2026 Engineering disclosures (<strong>73/77 programmes</strong> with verified annual fees; <strong>52/77 programmes</strong> with verified average, median, or highest CTC). Where an institution has not published a verifiable figure, fields stay explicitly null rather than estimated.
            </p>
          </div>
        </section>

        <section className="border-t border-border pt-8">
          <h2 className="display-heading text-2xl sm:text-3xl font-normal text-ink">
            How Recommendations &amp; Backtesting Work
          </h2>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-safe/20 bg-safe/8 rounded-xl p-4">
              <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-safe uppercase">
                Safe (≤ 0.80× Closing Rank)
              </span>
              <p className="text-sm text-muted leading-relaxed mt-2">
                Empirically calibrated with a 20% safety buffer against YoY closing shifts: admitted{" "}
                <strong>98.4%</strong> of the time across 515 cross-year 2024→2025 pairs (false optimism 1.6%).
              </p>
            </div>
            <div className="border border-target/20 bg-target/8 rounded-xl p-4">
              <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-target uppercase">
                Target (0.80× – 1.00×)
              </span>
              <p className="text-sm text-muted leading-relaxed mt-2">
                Competitive band close to the prior closing rank: admitted{" "}
                <strong>87.9%</strong> of the time across 2024→2025 cross-year checks.
              </p>
            </div>
            <div className="border border-dream/20 bg-dream/8 rounded-xl p-4">
              <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-dream uppercase">
                Dream (1.00× – 1.25×)
              </span>
              <p className="text-sm text-muted leading-relaxed mt-2">
                Reach options within 25% above closing rank: admitted{" "}
                <strong>38.1%</strong> of the time when cutoffs relax in subsequent years/rounds.
              </p>
            </div>
          </div>
          <p className="text-sm sm:text-base text-muted leading-relaxed mt-5">
            Match score is normalized to a strict <strong>100-point preference scale</strong> combining cutoff fit, branch priority, budget fit, city preference, and placement disclosure signal. Source confidence is rendered transparently as a verification label and never inflates numeric match scores.
          </p>
          <p className="mt-5 border-l-2 border-primary/40 pl-4 text-sm font-medium text-ink leading-relaxed">
            ChoicePilot uses deterministic explainable scoring and reproducible historical backtesting, not AI-generated admission guarantees.
          </p>
        </section>

        <section className="border-t border-border pt-8">
          <h2 className="display-heading text-2xl sm:text-3xl font-normal text-ink">
            Source Confidence Labels
          </h2>
          <div className="mt-4 flex flex-col gap-3">
            {confidenceLabels.map((item) => (
              <div
                key={item.label}
                className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 border border-border rounded-xl bg-surface p-4"
              >
                <span className={`data-label w-fit rounded-full border px-3 py-1 text-[10px] font-mono font-semibold tracking-widest uppercase ${item.className}`}>
                  {item.label}
                </span>
                <span className="text-sm text-muted leading-relaxed">
                  {item.description}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-border pt-8">
          <h2 className="display-heading text-2xl sm:text-3xl font-normal text-ink">
            Responsible Use
          </h2>
          <p className="text-sm sm:text-base text-muted leading-relaxed mt-4">
            Students should verify current-year DTE MP official counselling circulars, fee schedules, and seat matrices before locking their ordered preference list.
          </p>
        </section>
      </div>
    </main>
  );
}
