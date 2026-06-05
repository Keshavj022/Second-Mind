import { useEffect, useState } from "react";
import { useUiStore } from "@/store/uiStore";

/**
 * True when the user prefers reduced motion — via the OS media query OR the in-app
 * override (Settings). Ambient animation (orb breathing, particles, message cycling)
 * must consult this and halt when true.
 */
export function useReducedMotion() {
  const override = useUiStore((s) => s.reducedMotionOverride);
  const [system, setSystem] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystem(mq.matches);
    const onChange = (e) => setSystem(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return override || system;
}
