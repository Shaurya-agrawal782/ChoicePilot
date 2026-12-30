"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";

const SESSION_KEY = "cp_intro_seen";
const REVEAL_START_MS = 1150;
const UNMOUNT_DELAY_MS = 640;
const HARD_FALLBACK_MS = 2200;

/**
 * Brand-native SVG + Motion curtain preloader ("The Plotted Route").
 * Zero video download, GPU-accelerated transforms, plays once per browser tab session,
 * respects prefers-reduced-motion, and unmounts cleanly after lifting.
 */
export default function PlottedRoutePreloader() {
  const [phase, setPhase] = useState<"playing" | "exiting" | "done">("playing");
  const [progress, setProgress] = useState(0);

  const dismiss = useCallback(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("cp:intro-lift"));
    }
    setPhase((prev) => (prev === "playing" ? "exiting" : prev));
  }, []);

  useEffect(() => {
    const alreadySeen =
      document.documentElement.dataset.cpIntro === "skip" ||
      (() => {
        try {
          return sessionStorage.getItem(SESSION_KEY) === "1";
        } catch {
          return false;
        }
      })();
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (alreadySeen || reduced) {
      const id = window.requestAnimationFrame(() => setPhase("done"));
      return () => window.cancelAnimationFrame(id);
    }

    const start = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const pct = Math.min(100, Math.round(((now - start) / REVEAL_START_MS) * 100));
      setProgress(pct);
      if (pct < 100) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    const revealTimer = window.setTimeout(dismiss, REVEAL_START_MS);
    const fallbackTimer = window.setTimeout(dismiss, HARD_FALLBACK_MS);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(revealTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [dismiss]);

  useEffect(() => {
    if (phase !== "exiting") return;
    const unmountTimer = window.setTimeout(() => {
      setPhase("done");
    }, UNMOUNT_DELAY_MS);
    return () => window.clearTimeout(unmountTimer);
  }, [phase]);

  if (phase === "done") return null;

  const isExiting = phase === "exiting";

  return (
    <motion.div
      id="cp-preloader"
      aria-label="ChoicePilot intro animation"
      aria-hidden={isExiting}
      initial={{ y: "0%" }}
      animate={{ y: isExiting ? "-100%" : "0%" }}
      transition={{ duration: 0.62, ease: [0.76, 0, 0.24, 1] }}
      className={`fixed inset-0 z-[100] bg-forest text-surface flex flex-col justify-between p-6 sm:p-10 overflow-hidden will-change-transform ${
        isExiting ? "pointer-events-none" : ""
      }`}
    >
      {/* Subtle architectural blueprint grid */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.14]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="cp-intro-grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="#A4C9A7"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#cp-intro-grid)" />
      </svg>

      {/* Top Metadata Bar */}
      <motion.div
        animate={{ opacity: isExiting ? 0 : 1, y: isExiting ? -10 : 0 }}
        transition={{ duration: 0.28 }}
        className="relative z-10 flex items-center justify-between gap-4"
      >
        <span className="data-label text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.14em] text-mint/80">
          MP B.Tech Counselling · Field Guide
        </span>
        <span className="data-label text-[10px] font-mono tabular-nums tracking-[0.12em] text-[#D7ECD8]/80">
          {String(progress).padStart(2, "0")}%
        </span>
      </motion.div>

      {/* Center Animated Route Emblem + Wordmark */}
      <motion.div
        animate={{ opacity: isExiting ? 0 : 1, y: isExiting ? -28 : 0 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex flex-col items-center text-center my-auto px-2"
      >
        <div className="w-full max-w-[400px] sm:max-w-[440px]">
          <svg
            viewBox="0 0 440 164"
            fill="none"
            className="w-full h-auto overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <mask
                id="cp-dream-mask"
                maskUnits="userSpaceOnUse"
                x="70"
                y="18"
                width="276"
                height="74"
              >
                <motion.path
                  d="M 78 82 C 172 82, 232 28, 336 28"
                  stroke="#FFFFFF"
                  strokeWidth="6"
                  fill="none"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.62, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                />
              </mask>
            </defs>

            {/* Subtle concentric arcs from origin */}
            <circle cx="52" cy="82" r="54" stroke="#A4C9A7" strokeOpacity="0.16" />
            <circle cx="52" cy="82" r="96" stroke="#A4C9A7" strokeOpacity="0.1" />

            {/* DREAM dashed lavender curve (masked so dash pattern stays crisp during draw) */}
            <motion.path
              d="M 78 82 C 172 82, 232 28, 336 28"
              stroke="#A89AD8"
              strokeWidth="2"
              strokeDasharray="5 5"
              mask="url(#cp-dream-mask)"
              initial={{ opacity: 0.35 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            />
            {/* TARGET amber curve */}
            <motion.path
              d="M 78 82 C 180 82, 240 82, 336 82"
              stroke="#E6A865"
              strokeWidth="2.2"
              initial={{ pathLength: 0, opacity: 0.3 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
            />
            {/* SAFE bold mint-emerald curve */}
            <motion.path
              d="M 78 82 C 172 82, 232 136, 336 136"
              stroke="#CBF0B9"
              strokeWidth="3"
              initial={{ pathLength: 0, opacity: 0.3 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.58, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Endpoint dots & crisp mono band labels */}
            <motion.g
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, delay: 0.62 }}
            >
              <circle cx="336" cy="28" r="5" fill="#A89AD8" stroke="#102E27" strokeWidth="2" />
              <text x="350" y="32" fill="#D5CCF2" fontSize="10" fontFamily="var(--font-ibm-plex-mono), monospace" letterSpacing="1.2">
                DREAM
              </text>
            </motion.g>

            <motion.g
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25, delay: 0.65 }}
            >
              <circle cx="336" cy="82" r="5" fill="#E6A865" stroke="#102E27" strokeWidth="2" />
              <text x="350" y="86" fill="#FBE0BF" fontSize="10" fontFamily="var(--font-ibm-plex-mono), monospace" letterSpacing="1.2">
                TARGET
              </text>
            </motion.g>

            <motion.g
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.28, delay: 0.58 }}
            >
              <motion.circle
                cx="336"
                cy="136"
                r="10"
                stroke="#CBF0B9"
                strokeWidth="1.5"
                initial={{ scale: 0.5, opacity: 0.9 }}
                animate={{ scale: 1.6, opacity: 0 }}
                transition={{ duration: 0.7, delay: 0.62, ease: "easeOut" }}
              />
              <circle cx="336" cy="136" r="5.5" fill="#CBF0B9" stroke="#102E27" strokeWidth="2" />
              <text x="350" y="140" fill="#CBF0B9" fontSize="10" fontWeight="600" fontFamily="var(--font-ibm-plex-mono), monospace" letterSpacing="1.2">
                SAFE
              </text>
            </motion.g>

            {/* Origin mint brand square [↗] */}
            <motion.g
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "52px 82px" }}
            >
              <rect x="28" y="58" width="48" height="48" rx="13" fill="#CBF0B9" />
              <text
                x="52"
                y="90"
                textAnchor="middle"
                fill="#142B27"
                fontSize="22"
                fontWeight="600"
                fontFamily="var(--font-ibm-plex-mono), monospace"
              >
                ↗
              </text>
            </motion.g>
          </svg>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="display-heading text-[34px] sm:text-[46px] leading-none tracking-[-0.03em] text-surface mt-5"
        >
          ChoicePilot
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="data-label text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.14em] text-[#D7ECD8]/75 mt-3"
        >
          1,835 Verified Cutoffs · 98.4% Safe Hit Rate
        </motion.p>
      </motion.div>

      {/* Bottom bar: Skip action */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <span className="data-label text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.1em] text-[#D7ECD8]/55">
          DTE MP · 2024–2025
        </span>
        <button
          type="button"
          onClick={dismiss}
          className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.12em] text-[#D7ECD8]/80 hover:text-mint transition-colors px-2.5 py-1 rounded-[6px] border border-[#315247] hover:border-mint/50"
        >
          Skip →
        </button>
      </div>

      {/* Bottom progress hairline */}
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.08, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformOrigin: "0% 50%" }}
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-mint"
      />
    </motion.div>
  );
}
