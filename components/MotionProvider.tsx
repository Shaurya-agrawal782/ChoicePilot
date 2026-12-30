"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

/** Global motion configuration respecting OS prefers-reduced-motion across all routes. */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
