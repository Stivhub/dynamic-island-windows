import type { Transition } from "framer-motion";

/**
 * Authentic iPhone Dynamic Island spring physics.
 */
export const ISLAND_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.9,
};

export const ISLAND_SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 34,
  mass: 0.8,
};

export const CONTENT_FADE: Transition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1],
};

export const HUD_BAR_SPRING: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 34,
  mass: 0.7,
};
