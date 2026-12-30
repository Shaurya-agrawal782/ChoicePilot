import Link from "next/link";
import { formatFee } from "@/lib/formatters";
import { TYPE_COLORS, TYPE_LABELS } from "@/lib/constants";

interface Program {
  id: string;
  branchCode: string;
  branchName: string;
  annualFee: number | null;
  averagePackage: number | null;
}

interface College {
  id: string;
  name: string;
  slug: string;
  city: string;
  state?: string;
  type: string;
  programs: Program[];
}

export default function CollegeCard({ college }: { college: College }) {
  const typeColor = TYPE_COLORS[college.type] ?? "text-muted bg-tint border-transparent";
  const typeLabel = TYPE_LABELS[college.type] ?? college.type;

  const minFee = college.programs
    .map((p) => p.annualFee)
    .filter((f): f is number => f !== null)
    .sort((a, b) => a - b)[0];

  const avgPackages = college.programs
    .map((p) => p.averagePackage)
    .filter((p): p is number => p !== null);
  const maxAvgPackage = avgPackages.length > 0 ? Math.max(...avgPackages) : null;

  const branchSummary =
    college.programs.length > 0
      ? `${college.programs.map((p) => p.branchCode).slice(0, 4).join(", ")}${college.programs.length > 4 ? ` +${college.programs.length - 4}` : ""} · ${college.programs.length} programme${college.programs.length !== 1 ? "s" : ""}`
      : "No programmes listed";

  return (
    <article className="h-full bg-surface border border-border rounded-[16px] p-5 flex flex-col justify-between hover:border-border-strong hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-22px_rgba(16,46,39,0.28)] transition-all duration-200">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] px-2 py-0.5 rounded-[6px] border ${typeColor}`}
          >
            {typeLabel}
          </span>
          <span className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-muted">
            {college.city}
          </span>
        </div>

        <h2 className="display-heading text-[21px] sm:text-[22px] leading-snug tracking-[-0.02em] text-ink mt-3">
          {college.name}
        </h2>
        <p className="text-[12px] text-muted mt-1">{branchSummary}</p>

        <div className="h-px bg-border my-4" />

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="data-label text-[18px] sm:text-[20px] font-mono font-medium text-ink leading-tight tabular-nums">
              {minFee !== undefined ? formatFee(minFee) : "—"}
            </p>
            <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-1">
              {college.programs.length > 1 ? "FROM ANNUAL TUITION" : "ANNUAL TUITION"}
            </p>
          </div>
          <div>
            <p className="data-label text-[18px] sm:text-[20px] font-mono font-medium text-ink leading-tight tabular-nums">
              {maxAvgPackage !== null ? `₹${maxAvgPackage.toFixed(1)}L` : "—"}
            </p>
            <p className="data-label text-[9px] font-mono uppercase tracking-[0.06em] text-muted mt-1">
              AVG / MEDIAN
            </p>
          </div>
        </div>
      </div>

      <div className="mt-5">
        <Link
          href={`/colleges/${college.slug}`}
          className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
        >
          View college →
        </Link>
      </div>
    </article>
  );
}
