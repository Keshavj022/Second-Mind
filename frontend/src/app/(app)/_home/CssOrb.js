"use client";

import { TWIN_META } from "@/lib/twins";

const PULSE = { best: "5s", present: "4.2s", shadow: "6.4s" };
// The mockup's --orb-deep (inner-shadow tone) per twin, distinct from orb.outer.
const DEEP = { best: "#c4934a", present: "#3a6177", shadow: "#3a1a17" };
// Low-alpha glow (mockup --orb-glow). MUST be rgba — a solid hex in box-shadow
// renders a fully-opaque 80px halo that bleaches the whole card.
const GLOW = {
  best: "rgba(245,197,99,0.45)",
  present: "rgba(127,185,212,0.45)",
  shadow: "rgba(196,85,77,0.40)",
};

/**
 * A small, GPU-cheap CSS orb for the scroll-snap twin cards — the volumetric
 * box-shadow-stack sphere from the Dashboard mockup, with colors driven from
 * TWIN_META[name].orb. NOT an R3F canvas (the page's one allowed canvas is the
 * hero trinity). Breathes on the orb-pulse keyframe; halts under reduced motion
 * via the global prefers-reduced-motion rule in globals.css.
 */
export function CssOrb({ twin, size = 88 }) {
  const orb = TWIN_META[twin]?.orb ?? TWIN_META.present.orb;
  const core = orb.core;
  const deep = DEEP[twin] ?? orb.outer;
  const glow = GLOW[twin] ?? "rgba(127,185,212,0.4)";
  const pulse = PULSE[twin] ?? "5s";

  return (
    <span
      aria-hidden
      className="relative inline-block rounded-full"
      style={{
        width: size,
        height: size,
        // Drive the breath via inline style (global prefers-reduced-motion rule
        // in globals.css halts it). Avoids a fragile nested var() in a Tailwind
        // arbitrary animation utility.
        animation: `orb-pulse ${pulse} ease-in-out infinite`,
        background:
          `radial-gradient(circle at 32% 26%, rgba(255,255,255,0.9), transparent 38%),` +
          `radial-gradient(circle at 70% 75%, ${deep}, transparent 60%),` +
          `radial-gradient(circle at 50% 55%, ${core}, ${deep} 60%, #060611 95%)`,
        boxShadow:
          `inset 0 0 14px rgba(255,255,255,0.18),` +
          `inset 0 -8px 24px rgba(0,0,0,0.45),` +
          `0 0 16px ${glow},` +
          `0 0 40px ${glow},` +
          `0 0 80px ${glow}`,
      }}
    >
      <span
        aria-hidden
        className="absolute rounded-full blur-[6px]"
        style={{
          inset: -20,
          zIndex: -1,
          opacity: 0.5,
          background: `radial-gradient(closest-side, ${glow}, transparent 70%)`,
        }}
      />
    </span>
  );
}
