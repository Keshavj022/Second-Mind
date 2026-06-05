"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * Bridges the combined reduced-motion preference (OS media query OR the in-app Settings
 * override) to BOTH animation systems at once:
 *   - Framer Motion, via <MotionConfig reducedMotion> wrapping the whole tree.
 *   - CSS keyframes / inline-style animations, via a `data-reduce-motion` attribute on
 *     <html> that globals.css keys off (the @media rule only sees the OS setting, so the
 *     in-app toggle would otherwise be ignored by orb breathing, drift particles, etc.).
 */
export function MotionSync({ children }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduce ? "true" : "false";
  }, [reduce]);

  return <MotionConfig reducedMotion={reduce ? "always" : "never"}>{children}</MotionConfig>;
}
