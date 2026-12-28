import Link from "next/link";

interface WorkspaceHeaderProps {
  backHref?: string;
  backLabel?: string;
  active?: "colleges" | "predictor" | "about-data" | "dashboard" | "admin";
}

export default function WorkspaceHeader({
  backHref = "/",
  backLabel = "← Home",
  active,
}: WorkspaceHeaderProps) {
  const linkClass = (key: WorkspaceHeaderProps["active"]) =>
    `data-label text-[10px] font-mono font-semibold tracking-widest uppercase transition-colors ${
      active === key ? "text-ink" : "text-muted hover:text-ink"
    }`;

  return (
    <header className="border-b border-border/60 bg-surface sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-6 md:px-12 h-14 flex items-center justify-between gap-4">
        <Link
          href={backHref}
          className="data-label text-xs font-mono font-semibold text-muted hover:text-ink transition-colors tracking-wide flex items-center gap-1.5 shrink-0"
        >
          {backLabel}
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6 overflow-x-auto">
          <Link href="/colleges" className={linkClass("colleges")}>
            Colleges
          </Link>
          <Link href="/predictor" className={linkClass("predictor")}>
            Predictor
          </Link>
          <Link href="/about-data" className={linkClass("about-data")}>
            Data Policy
          </Link>
          <Link href="/dashboard" className={linkClass("dashboard")}>
            Dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}

