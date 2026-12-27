"use client";

import type * as React from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";

// The web's movement: content doesn't appear, it settles into place.
// The entering side of a route change is the live DOM, so it plays
// these variants; the leaving side is the browser's snapshot of the
// page it replaces, which can play no live animation at all, so its
// choreography lives in CSS instead (app/globals.css), where an
// unmount is allowed to run.
//
// Keep the feel: an 8px rise in about 300ms, ease-out, no overshoot.
// A screen is a stage and its items cascade in; the stage itself
// carries only the timing of that cascade.

const travel = 8;
const easeOut: [number, number, number, number] = [0.22, 1, 0.36, 1];

const settled: { screen: Variants; item: Variants } = {
  screen: {
    hidden: {},
    enter: {
      transition: { staggerChildren: 0.06, delayChildren: 0.05 },
    },
  },
  item: {
    hidden: { opacity: 0, y: travel },
    enter: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.3, ease: easeOut, type: "tween" },
    },
  },
};

// For the people who ask for a calmer web: no travel at all, just a
// quick appear. The CSS side of the route change drops its movement
// under the same setting, in app/globals.css.
const still: { screen: Variants; item: Variants } = {
  screen: {
    hidden: {},
    enter: { transition: { staggerChildren: 0, delayChildren: 0 } },
  },
  item: {
    hidden: { opacity: 0 },
    enter: { opacity: 1, transition: { duration: 0.15 } },
  },
};

function useStage() {
  const prefersReduced = useReducedMotion();
  return prefersReduced ? still : settled;
}

// A screen stages its items: it appears first and then lets them
// cascade in, each rising from just below where it will rest.
export function Screen({ children }: { children: React.ReactNode }) {
  const { screen } = useStage();
  return (
    <motion.div variants={screen} initial="hidden" animate="enter">
      {children}
    </motion.div>
  );
}

// An item is the unit of the cascade: one thing, one rise.
export function Item({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { item } = useStage();
  return (
    <motion.div variants={item} className={className} style={style}>
      {children}
    </motion.div>
  );
}
