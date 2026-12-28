import Link from "next/link";
import WorkspaceHeader from "@/components/WorkspaceHeader";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader />

      <div className="max-w-xl mx-auto px-6 pt-24 text-center">
        <span className="data-label text-[10px] font-mono font-bold tracking-widest px-2.5 py-1 rounded border uppercase text-muted bg-border/30 border-border">
          404 · Page Not Found
        </span>
        <h1 className="display-heading text-3xl sm:text-4xl font-normal leading-tight text-ink mt-6 mb-3">
          This route does not exist.
        </h1>
        <p className="text-sm text-muted mb-8 leading-relaxed">
          The college profile or counselling page you requested could not be found. It may have been moved or removed.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/colleges"
            className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/95 rounded-full transition-colors"
          >
            Browse Colleges
          </Link>
          <Link
            href="/predictor"
            className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-ink border border-border bg-surface hover:border-primary/40 rounded-full transition-colors"
          >
            Open Predictor
          </Link>
        </div>
      </div>
    </main>
  );
}
