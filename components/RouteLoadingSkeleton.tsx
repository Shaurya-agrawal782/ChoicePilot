import WorkspaceHeader from "@/components/WorkspaceHeader";

export default function RouteLoadingSkeleton({
  eyebrow,
  cards = 4,
  active,
  backHref = "/",
  backLabel = "← Home",
}: {
  eyebrow: string;
  cards?: number;
  active?: "colleges" | "predictor" | "about-data" | "dashboard" | "admin";
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader backHref={backHref} backLabel={backLabel} active={active} />

      <div className="max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-10">
        <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-3">
          {eyebrow}
        </span>
        <div className="h-10 w-72 max-w-full bg-border/40 rounded-lg animate-pulse mb-3" />
        <div className="h-4 w-96 max-w-full bg-border/30 rounded animate-pulse" />
      </div>

      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Array.from({ length: cards }).map((_, idx) => (
            <div
              key={idx}
              className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-4"
            >
              <div className="h-4 w-24 bg-border/40 rounded animate-pulse" />
              <div className="h-6 w-3/4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 w-1/2 bg-border/30 rounded animate-pulse" />
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border/40">
                <div className="h-8 bg-border/30 rounded animate-pulse" />
                <div className="h-8 bg-border/30 rounded animate-pulse" />
                <div className="h-8 bg-border/30 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
