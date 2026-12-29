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
    <div className="flex items-center gap-3">
      <span className="text-[12px] text-muted w-[92px] shrink-0 truncate">
        {label}
      </span>
      <div className="flex-1 bg-tint rounded-full h-[6px] overflow-hidden">
        <div
          className="bg-primary h-[6px] rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="data-label text-[11px] font-mono font-medium text-ink w-11 text-right shrink-0 tabular-nums">
        {value}/{max}
      </span>
    </div>
  );
}
