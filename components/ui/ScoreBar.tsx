"use client";

import { motion, useReducedMotion } from "motion/react";

export default function ScoreBar({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const shouldReduceMotion = useReducedMotion();
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  return (
    <div className="flex items-center gap-3">
      <span className="text-[12px] text-muted w-[92px] shrink-0 truncate">
        {label}
      </span>
      <div className="flex-1 bg-tint rounded-full h-[6px] overflow-hidden">
        <motion.div
          className="bg-primary h-[6px] rounded-full w-full origin-left"
          initial={shouldReduceMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: ratio }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <span className="data-label text-[11px] font-mono font-medium text-ink w-11 text-right shrink-0 tabular-nums">
        {value}/{max}
      </span>
    </div>
  );
}
