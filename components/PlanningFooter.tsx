/** Shared muted footer matching the Field Guide Figma planning pages. */
export default function PlanningFooter({
  internal = false,
}: {
  internal?: boolean;
}) {
  return (
    <footer className="no-print mt-auto bg-tint border-t border-border">
      <div className="max-w-[1280px] mx-auto px-5 md:px-10 py-5">
        {internal ? (
          <p className="data-label text-[10px] font-mono text-muted tracking-wide">
            ChoicePilot · Internal data operations
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.08em] text-muted">
              CHOICEPILOT / MP COUNSELLING FIELD GUIDE
            </p>
            <p className="text-[12px] text-muted leading-relaxed">
              Historical data is for planning. Verify current DTE MP counselling notices before locking choices.
            </p>
          </div>
        )}
      </div>
    </footer>
  );
}
