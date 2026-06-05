"use client";

import Link from "next/link";
import { Settings } from "lucide-react";

/**
 * Dashboard header chrome (mockup .top-toolbar): a tiny CSS "app-orb" mark + the
 * product name on the left, and a settings/gear link on the right. The orb is a
 * pure-CSS radial-gradient sphere (NOT a canvas) breathing on the orb-pulse keyframe.
 */
export function AppOrbMark() {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="h-[22px] w-[22px] rounded-full motion-safe:animate-[orb-pulse_5s_ease-in-out_infinite]"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.6), rgba(127,185,212,0.5) 40%, transparent 75%)," +
              "radial-gradient(circle at 65% 70%, rgba(245,197,99,0.45), rgba(196,85,77,0.3) 50%, transparent 80%)," +
              "radial-gradient(circle at 50% 50%, #1a1a2e, #07070f 80%)",
            boxShadow:
              "inset 0 0 6px rgba(255,255,255,0.15), 0 0 10px rgba(127,185,212,0.4)",
          }}
        />
        <span className="font-display text-[13px] font-medium tracking-[0.02em] text-ink">
          Second Mind
        </span>
      </div>
      <Link
        href="/settings"
        aria-label="Settings"
        className="grid h-8 w-8 place-items-center rounded-full border border-mist bg-surface-4 text-ink-faint backdrop-blur-md transition-colors hover:border-haze hover:text-ink-soft"
      >
        <Settings size={14} strokeWidth={1.5} />
      </Link>
    </div>
  );
}
