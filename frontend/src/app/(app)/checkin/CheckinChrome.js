"use client";

import { TWIN_META } from "@/lib/twins";

const BEST = TWIN_META.best;

/**
 * Small gold CSS app-orb for the check-in header (NOT an R3F canvas — perf rule:
 * one canvas per page, and this page wants none). Colors are driven from
 * TWIN_META.best.orb. Breathes via the locked global `orb-pulse` keyframe.
 */
export function CheckinHeaderOrb() {
  const { core, mid, outer } = BEST.orb;
  return (
    <span
      aria-hidden
      className="relative h-9 w-9 shrink-0 rounded-full"
      style={{
        background: `
          radial-gradient(circle at 32% 26%, rgba(255,255,255,0.9), transparent 38%),
          radial-gradient(circle at 70% 75%, var(--best-deep), transparent 60%),
          radial-gradient(circle at 50% 55%, ${core}, ${mid} 55%, var(--void) 95%)`,
        boxShadow: `
          inset 0 0 8px rgba(255,255,255,0.18),
          inset 0 -4px 12px rgba(0,0,0,0.4),
          0 0 10px var(--best-glow),
          0 0 24px ${outer}`,
        animation: "orb-pulse 5s ease-in-out infinite",
      }}
    >
      <span
        aria-hidden
        className="absolute -inset-3 -z-10 rounded-full blur-[4px]"
        style={{
          background: "radial-gradient(closest-side, var(--best-glow), transparent 70%)",
          opacity: 0.55,
        }}
      />
    </span>
  );
}

/** Green "live / listening" dot with an expanding pulse ring. */
export function LiveDot() {
  return (
    <span className="relative inline-flex h-[7px] w-[7px] items-center justify-center" title="listening">
      <span
        className="h-[7px] w-[7px] rounded-full"
        style={{
          background: "var(--best-inflect)",
          boxShadow: "0 0 8px color-mix(in srgb, var(--best-inflect) 90%, transparent)",
        }}
      />
      <span
        aria-hidden
        className="absolute inset-[-3px] rounded-full"
        style={{
          border: "1px solid color-mix(in srgb, var(--best-inflect) 60%, transparent)",
          animation: "live-pulse 1.8s ease-out infinite",
        }}
      />
    </span>
  );
}

/** Three pulsing gold dots — the twin "is here / typing" indicator. */
export function TypingIndicator() {
  return (
    <span
      className="checkin-typing inline-flex items-center gap-1 rounded-[18px] rounded-bl-[6px] border border-mist px-3.5 py-3"
      aria-label="Best Self is here"
      style={{
        background: "linear-gradient(160deg, var(--surface-4), var(--surface-2))",
        boxShadow: "0 0 20px -6px color-mix(in srgb, var(--best-inflect) 22%, transparent)",
      }}
    >
      <span />
      <span />
      <span />
    </span>
  );
}
