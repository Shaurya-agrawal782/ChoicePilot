"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";

/**
 * Counts up the leading numeric portion of a metric string when scrolled into view
 * (e.g. "1,835", "98.4%", "73 / 77", "52 / 77") while preserving the exact final value
 * for SSR and reduced-motion users.
 */
export default function AnimatedCounter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const shouldReduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView || shouldReduceMotion) return;

    const match = value.match(/^([\d,]+(?:\.\d+)?)(.*)$/);
    if (!match) return;

    const target = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(target)) return;

    const decimals = match[1].includes(".")
      ? match[1].split(".")[1].length
      : 0;
    const useCommas = match[1].includes(",");
    const suffix = match[2] ?? "";
    const durationMs = 780;
    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = target * eased;

      let formatted: string;
      if (decimals > 0) {
        formatted = current.toFixed(decimals);
      } else {
        const rounded = Math.round(current);
        formatted = useCommas
          ? rounded.toLocaleString("en-IN")
          : String(rounded);
      }

      setDisplay(`${formatted}${suffix}`);
      if (t < 1) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        setDisplay(value);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, shouldReduceMotion, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display}
    </span>
  );
}
