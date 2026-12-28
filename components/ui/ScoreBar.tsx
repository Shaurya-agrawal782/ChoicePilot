export default function ScoreBar({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="data-label text-[9px] font-mono text-muted uppercase tracking-wider w-16 shrink-0">
        {label}
      </span>
      <div className="flex-1 bg-border/40 rounded-full h-1 overflow-hidden">
        <div
          className="bg-primary/50 h-1 rounded-full"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="data-label text-[9px] font-mono text-ink w-9 text-right shrink-0">
        {value}/{max}
      </span>
    </div>
  );
}

