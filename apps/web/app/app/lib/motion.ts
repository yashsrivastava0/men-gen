import type { Transition } from "motion/react";

/**
 * How things move on this site, in one place. Springs for anything a person can interrupt (they keep
 * the speed of the move they cut short); eases for fades. Durations are in seconds.
 *
 * With reduced motion, `MotionConfig reducedMotion="user"` (root.tsx) turns moves into fades; code that
 * moves things itself asks `useReducedMotion`.
 */
export const SPRING = {
  /** The camera: the phone between places, the map to a screen. */
  camera: { type: "spring", visualDuration: 0.62, bounce: 0.12 },
  /** A piece of the page finding its place. */
  settle: { type: "spring", visualDuration: 0.36, bounce: 0.14 },
  /** Small answers to a tap. */
  snap: { type: "spring", visualDuration: 0.2, bounce: 0.1 },
  /** Following a finger or the pointer. */
  follow: { type: "spring", stiffness: 260, damping: 30, mass: 0.7 },
} as const satisfies Record<string, Transition>;

export const EASE = {
  glide: [0.22, 1, 0.36, 1],
  soft: [0.4, 0, 0.2, 1],
  camera: [0.32, 0.02, 0.12, 1],
} as const;

export const TIME = {
  quick: 0.14,
  base: 0.22,
  move: 0.36,
  page: 0.5,
} as const;

/** A new piece of content comes up a little and fades in; leaving is quicker and does not move. */
export const RISE = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: TIME.quick } },
  transition: { ...SPRING.settle, opacity: { duration: TIME.base } },
} as const;

/** A list whose lines come in one after the other, quickly. */
export const cascade = (index: number, step = 0.035, most = 10) => Math.min(index, most) * step;
