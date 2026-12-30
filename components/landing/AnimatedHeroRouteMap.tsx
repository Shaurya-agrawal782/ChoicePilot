"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

type RouteBand = "DREAM" | "TARGET" | "SAFE";

interface RouteSpec {
  band: RouteBand;
  badgeClass: string;
  cardClass: string;
  activeCardClass: string;
  title: string;
  meta: string;
  topPct: string;
  path: string;
  stroke: string;
  pulseColor: string;
  strokeWidth: number;
  activeStrokeWidth: number;
  dotX: number;
  dotY: number;
  dashed?: boolean;
  pulseDuration: number;
  pulseDelay: number;
  drawDelay: number;
}

const ROUTES: readonly RouteSpec[] = [
  {
    band: "DREAM",
    badgeClass: "bg-dream-bg text-dream",
    cardClass: "bg-surface border-[#C9DFCA]",
    activeCardClass: "bg-[#FAF8FE] border-[#9B8CC9] shadow-md",
    title: "SGSITS Indore",
    meta: "CSE",
    topPct: "16.5%",
    path: "M136 242 C180 242 240 127 292 127 H316",
    stroke: "#7C6BA8",
    pulseColor: "#B7A8E6",
    strokeWidth: 2,
    activeStrokeWidth: 2.8,
    dotX: 292,
    dotY: 127,
    dashed: true,
    pulseDuration: 3.1,
    pulseDelay: 0.4,
    drawDelay: 0.16,
  },
  {
    band: "TARGET",
    badgeClass: "bg-target-bg text-target",
    cardClass: "bg-surface border-[#C9DFCA]",
    activeCardClass: "bg-[#FFFBF5] border-[#D69D5E] shadow-md",
    title: "LNCT Bhopal",
    meta: "CSE",
    topPct: "40.5%",
    path: "M136 242 C180 242 240 231 292 231 H316",
    stroke: "#A96324",
    pulseColor: "#F2B66D",
    strokeWidth: 2,
    activeStrokeWidth: 2.9,
    dotX: 292,
    dotY: 231,
    pulseDuration: 2.7,
    pulseDelay: 1.0,
    drawDelay: 0.22,
  },
  {
    band: "SAFE",
    badgeClass: "bg-safe-bg text-safe",
    cardClass: "bg-[#F5FCF2] border-[#93C597]",
    activeCardClass: "bg-[#EEF9EA] border-[#086449] shadow-md",
    title: "UEC Ujjain",
    meta: "CSE · ₹25K /yr",
    topPct: "64.5%",
    path: "M136 242 C180 242 240 335 292 335 H316",
    stroke: "#086449",
    pulseColor: "#5BD08B",
    strokeWidth: 3,
    activeStrokeWidth: 3.8,
    dotX: 292,
    dotY: 335,
    pulseDuration: 2.4,
    pulseDelay: 0.1,
    drawDelay: 0.08,
  },
] as const;

const CYCLE_ORDER: readonly RouteBand[] = ["SAFE", "TARGET", "DREAM"];

/**
 * Interactive, continuously animated SVG route map for the Field Guide Hero.
 * Replicates exact Figma vectors while adding radar ring waves, flowing signal
 * pulses along Bezier curves, idle spotlight cycling, and hover route highlighting.
 */
export default function AnimatedHeroRouteMap({
  previewRank,
  introReady,
}: {
  previewRank: string;
  introReady: boolean;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [hoveredBand, setHoveredBand] = useState<RouteBand | null>(null);
  const [cycleIndex, setCycleIndex] = useState(0);

  // Subtle idle cycle spotlighting SAFE -> TARGET -> DREAM when pointer is away.
  useEffect(() => {
    if (shouldReduceMotion || hoveredBand !== null) return;
    const id = window.setInterval(() => {
      setCycleIndex((prev) => (prev + 1) % CYCLE_ORDER.length);
    }, 3400);
    return () => window.clearInterval(id);
  }, [shouldReduceMotion, hoveredBand]);

  const activeBand: RouteBand =
    hoveredBand ?? (shouldReduceMotion ? "SAFE" : CYCLE_ORDER[cycleIndex]);

  return (
    <div
      className="relative w-full aspect-[572/465] rounded-[26px] bg-map border border-[#D1E2D3] overflow-hidden select-none shadow-[0_14px_40px_-24px_rgba(16,46,39,0.28)]"
      aria-label="Interactive rank to shortlist route map"
      onMouseLeave={() => setHoveredBand(null)}
    >
      {/* Animated SVG Canvas matching exact Figma geometry (572 x 465) */}
      <svg
        viewBox="0 0 572 465"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="cp-hero-map-grid"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#A4C9A7"
              strokeOpacity="0.34"
            />
          </pattern>

          {/* Mask keeps DREAM curve dashed cleanly while pathLength draws in */}
          <mask
            id="cp-hero-dream-mask"
            maskUnits="userSpaceOnUse"
            x="130"
            y="120"
            width="192"
            height="130"
          >
            <motion.path
              d="M136 242 C180 242 240 127 292 127 H316"
              stroke="#FFFFFF"
              strokeWidth="6"
              fill="none"
              initial={shouldReduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: introReady ? 1 : 0 }}
              transition={{ duration: 0.75, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            />
          </mask>

          <filter id="cp-pulse-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle 24px field-guide grid */}
        <rect width="572" height="465" fill="url(#cp-hero-map-grid)" />

        {/* Concentric static anchor rings from origin (36, 252) */}
        <circle cx="36" cy="252" r="78" stroke="#B8D8B9" />
        <circle cx="36" cy="252" r="112" stroke="#B8D8B9" />
        <circle cx="36" cy="252" r="146" stroke="#B8D8B9" />

        {/* Outward breathing radar waves from CRL origin */}
        {!shouldReduceMotion &&
          [0, 1.4].map((delay) => (
            <motion.circle
              key={delay}
              cx="36"
              cy="252"
              r="78"
              stroke="#086449"
              strokeWidth="1.2"
              fill="none"
              style={{ transformOrigin: "36px 252px" }}
              initial={{ scale: 0.72, opacity: 0.35 }}
              animate={{ scale: 2.15, opacity: 0 }}
              transition={{
                duration: 2.8,
                delay,
                repeat: Infinity,
                ease: "easeOut",
              }}
            />
          ))}

        {/* Three exact Bezier route curves + flowing live signal pulses */}
        {ROUTES.map((route) => {
          const isHighlighted = activeBand === route.band;
          const isDimmed = hoveredBand !== null && !isHighlighted;
          const targetOpacity = isDimmed ? 0.32 : isHighlighted ? 1 : 0.85;

          return (
            <g key={route.band}>
              {/* Base curve */}
              {route.dashed ? (
                <motion.path
                  d={route.path}
                  stroke={route.stroke}
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                  fill="none"
                  mask="url(#cp-hero-dream-mask)"
                  animate={{
                    opacity: targetOpacity,
                    strokeWidth: isHighlighted
                      ? route.activeStrokeWidth
                      : route.strokeWidth,
                  }}
                  transition={{ duration: 0.25 }}
                />
              ) : (
                <motion.path
                  d={route.path}
                  stroke={route.stroke}
                  strokeLinecap="round"
                  fill="none"
                  initial={shouldReduceMotion ? false : { pathLength: 0 }}
                  animate={{
                    pathLength: introReady ? 1 : 0,
                    opacity: targetOpacity,
                    strokeWidth: isHighlighted
                      ? route.activeStrokeWidth
                      : route.strokeWidth,
                  }}
                  transition={{
                    pathLength: {
                      duration: 0.72,
                      delay: route.drawDelay,
                      ease: [0.22, 1, 0.36, 1],
                    },
                    opacity: { duration: 0.25 },
                    strokeWidth: { duration: 0.25 },
                  }}
                />
              )}

              {/* Continuous flowing comet/signal streak along the route */}
              {!shouldReduceMotion && introReady && (
                <motion.path
                  d={route.path}
                  stroke={route.pulseColor}
                  strokeLinecap="round"
                  fill="none"
                  filter="url(#cp-pulse-glow)"
                  strokeWidth={isHighlighted ? 4.2 : 3}
                  initial={{ pathLength: 0.14, pathOffset: -0.14, opacity: 0 }}
                  animate={{
                    pathOffset: [-0.14, 1.04],
                    opacity: isDimmed ? [0, 0.22, 0.22, 0] : [0, 0.95, 0.95, 0],
                  }}
                  transition={{
                    duration: route.pulseDuration,
                    delay: route.pulseDelay,
                    repeat: Infinity,
                    repeatDelay: 0.55,
                    ease: "easeInOut",
                  }}
                />
              )}

              {/* Expanding arrival pulse halo around each endpoint dot */}
              {!shouldReduceMotion && isHighlighted && (
                <motion.circle
                  cx={route.dotX}
                  cy={route.dotY}
                  r="6"
                  stroke={route.stroke}
                  strokeWidth="1.6"
                  fill="none"
                  style={{ transformOrigin: `${route.dotX}px ${route.dotY}px` }}
                  initial={{ scale: 0.8, opacity: 0.75 }}
                  animate={{ scale: 2.3, opacity: 0 }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              )}

              {/* Endpoint dot */}
              <motion.circle
                cx={route.dotX}
                cy={route.dotY}
                r={isHighlighted ? 5.2 : 4.5}
                fill={route.stroke}
                stroke="#DCEFDA"
                strokeWidth="1.8"
                animate={{ opacity: isDimmed ? 0.35 : 1 }}
                transition={{ duration: 0.25 }}
              />
            </g>
          );
        })}

        {/* Origin emitter node dot right beside CRL badge */}
        <circle cx="136" cy="242" r="3.5" fill="#102E27" />
        {!shouldReduceMotion && (
          <motion.circle
            cx="136"
            cy="242"
            r="3.5"
            stroke="#086449"
            strokeWidth="1.5"
            fill="none"
            style={{ transformOrigin: "136px 242px" }}
            animate={{ scale: [1, 2.8], opacity: [0.65, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
          />
        )}
      </svg>

      {/* Top title & Live status / EXAMPLE badge */}
      <div className="absolute top-[4.3%] left-[3.5%] right-[3.5%] flex items-center justify-between gap-2 z-10">
        <span className="inline-flex items-center gap-1.5 data-label text-[9px] sm:text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
          <span className="relative inline-flex h-1.5 w-1.5">
            {!shouldReduceMotion && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-60" />
            )}
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
          </span>
          RANK → SHORTLIST
        </span>
        <span className="data-label px-2 py-0.5 rounded-[6px] bg-[#F5FAF2]/95 border border-[#C9DFCA]/60 text-muted text-[8px] sm:text-[9px] font-mono font-medium uppercase tracking-[0.06em]">
          EXAMPLE
        </span>
      </div>

      {/* Interactive JEE Main CRL Rank badge */}
      <motion.div
        key={previewRank}
        initial={shouldReduceMotion ? false : { scale: 1.05 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 24 }}
        className="absolute left-[1.6%] bg-forest text-surface rounded-[8px] sm:rounded-[10px] px-2 py-1.5 sm:px-3.5 sm:py-2.5 shadow-[0_8px_20px_-10px_rgba(16,46,39,0.55)] border border-[#245246] z-10"
        style={{ top: "44.3%" }}
      >
        <span className="block data-label text-[7px] sm:text-[9px] font-mono uppercase tracking-[0.06em] text-[#D7ECD8]">
          JEE Main CRL
        </span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={previewRank}
            initial={shouldReduceMotion ? false : { opacity: 0.4, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 4 }}
            transition={{ duration: 0.16 }}
            className="block data-label text-[13px] sm:text-[20px] font-mono font-medium leading-tight tracking-tight mt-0.5 tabular-nums"
          >
            {previewRank}
          </motion.span>
        </AnimatePresence>
      </motion.div>

      {/* Right route cards aligned to vector curve endpoints */}
      {ROUTES.map((route, idx) => {
        const isHighlighted = activeBand === route.band;
        const isDimmed = hoveredBand !== null && !isHighlighted;

        return (
          <motion.div
            key={route.band}
            role="button"
            tabIndex={0}
            aria-label={`Highlight ${route.band} route: ${route.title} ${route.meta}`}
            onMouseEnter={() => setHoveredBand(route.band)}
            onFocus={() => setHoveredBand(route.band)}
            onBlur={() => setHoveredBand(null)}
            onClick={() => setHoveredBand(route.band)}
            initial={shouldReduceMotion ? false : { opacity: 0, x: 14 }}
            animate={{
              opacity: introReady ? (isDimmed ? 0.58 : 1) : 0,
              x: introReady ? (isHighlighted ? -3 : 0) : 14,
              scale: isHighlighted ? 1.015 : 1,
            }}
            transition={{
              opacity: { duration: 0.28, delay: introReady ? idx * 0.08 : 0 },
              x: { type: "spring", stiffness: 360, damping: 28 },
              scale: { type: "spring", stiffness: 380, damping: 26 },
            }}
            className={`absolute left-[54.8%] right-[3.8%] rounded-[10px] sm:rounded-[12px] border px-2 py-1.5 sm:px-3.5 sm:py-2.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary/40 transition-colors z-10 ${
              isHighlighted ? route.activeCardClass : `${route.cardClass} shadow-xs`
            }`}
            style={{ top: route.topPct }}
          >
            <div className="flex items-center justify-between gap-1">
              <span
                className={`inline-flex items-center px-1.5 py-px sm:py-0.5 rounded-[5px] sm:rounded-[6px] data-label text-[7px] sm:text-[9px] font-mono font-medium uppercase tracking-[0.06em] leading-tight ${route.badgeClass}`}
              >
                {route.band}
              </span>
              {isHighlighted && !shouldReduceMotion && (
                <motion.span
                  layoutId="cp-hero-active-dot"
                  className="hidden sm:inline-block w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: route.stroke }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
            </div>
            <p className="text-[10.5px] sm:text-[14px] font-semibold text-ink leading-tight mt-0.5 sm:mt-1 truncate">
              {route.title}
            </p>
            <p className="data-label text-[8px] sm:text-[10px] font-mono text-muted leading-tight mt-0.5 truncate">
              {route.meta}
            </p>
          </motion.div>
        );
      })}

      {/* Bottom context */}
      <div className="absolute bottom-[3.4%] left-[3.5%] right-[3.5%] z-10">
        <div className="h-px bg-[#B7D3B8] mb-2" />
        <p className="data-label text-[8px] sm:text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-muted truncate">
          ILLUSTRATIVE ROUTES · MP DOMICILE / OPEN
        </p>
      </div>
    </div>
  );
}
