"use client";

import * as React from "react";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";

/**
 * Wraps the current page in a `motion.div` keyed by pathname.
 *
 * Uses `initial` + `animate` only (no `exit`, no `AnimatePresence`).
 * The entering page fades in from slightly below with a brief duration.
 * The leaving page simply unmounts — the browser reflows the new page in
 * its place. This avoids the timing race condition that `AnimatePresence`
 * creates (the old child must be at full opacity before its exit
 * animation fires, causing a visible flash).
 */
export function PageTransitionShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      className="flex min-h-0 flex-1 flex-col h-full"
    >
      {children}
    </motion.div>
  );
}
