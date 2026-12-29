"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type LocomotiveScroll from "locomotive-scroll";

interface SmoothScrollContextValue {
  scrollToTop: () => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue>({
  scrollToTop: () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  },
});

/** Accesses the active Locomotive Scroll v5 instance helpers for programmatic scrolling. */
export function useSmoothScroll() {
  return useContext(SmoothScrollContext);
}

/**
 * Mounts Locomotive Scroll v5 (Lenis-powered native smooth scroll) across all routes.
 * Uses live dimensions + body ResizeObserver so async pages (/colleges, /predictor, /dashboard)
 * never clamp scrolling to a stale initial loading height.
 */
export default function SmoothScrollProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const scrollRef = useRef<LocomotiveScroll | null>(null);

  const scrollToTop = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo(0, { duration: 0.7 });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    let cancelled = false;
    let observer: ResizeObserver | null = null;
    let resizeRaf: number | null = null;

    const rafId = window.requestAnimationFrame(() => {
      void import("locomotive-scroll").then(({ default: LocomotiveScrollImpl }) => {
        if (cancelled) return;

        const instance = new LocomotiveScrollImpl({
          lenisOptions: {
            content: document.body,
            lerp: 0.085,
            smoothWheel: true,
            wheelMultiplier: 1,
            touchMultiplier: 1,
            autoResize: true,
            naiveDimensions: true,
            anchors: true,
          },
        });
        scrollRef.current = instance;

        observer = new ResizeObserver(() => {
          if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
          resizeRaf = window.requestAnimationFrame(() => {
            instance.resize();
          });
        });
        observer.observe(document.body);
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
      observer?.disconnect();
      scrollRef.current?.destroy();
      scrollRef.current = null;
    };
  }, [pathname]);

  return (
    <SmoothScrollContext.Provider value={{ scrollToTop }}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
