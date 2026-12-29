"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type LocomotiveScroll from "locomotive-scroll";

/**
 * Mounts Locomotive Scroll v5 (Lenis-powered native smooth scroll) across all routes.
 * Preserves position: sticky, keyboard navigation, print layout, and reduced-motion preferences.
 */
export default function SmoothScrollProvider({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const scrollRef = useRef<LocomotiveScroll | null>(null);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReducedMotion) return;

    let cancelled = false;

    const rafId = window.requestAnimationFrame(() => {
      void import("locomotive-scroll").then(({ default: LocomotiveScrollImpl }) => {
        if (cancelled) return;
        scrollRef.current = new LocomotiveScrollImpl({
          lenisOptions: {
            lerp: 0.085,
            smoothWheel: true,
            wheelMultiplier: 1,
            touchMultiplier: 1,
            autoResize: true,
            anchors: true,
          },
        });
      });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      scrollRef.current?.destroy();
      scrollRef.current = null;
    };
  }, [pathname]);

  return <>{children}</>;
}
