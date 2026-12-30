"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";

/**
 * Lightweight opacity-only route entrance transition.
 * Avoids ancestor transforms so sticky WorkspaceHeader stays locked cleanly.
 */
export default function Template({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0.92 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="flex-1 flex flex-col"
    >
      {children}
    </motion.div>
  );
}
