"use client";

import { TWIN_META } from "@/lib/twins";

const ORDER = ["best", "present", "shadow"];

/** 2D CSS-gradient orbs for when WebGL is unavailable — multi-stop to echo the 3D palette. */
export function Orb2DFallback({ twins, onSelect }) {
  return (
    <div className="flex h-full w-full flex-wrap items-center justify-center gap-10">
      {ORDER.map((twin) => {
        const weight = twins?.[twin]?.weight ?? 0.4;
        const size = 96 + weight * 96;
        const meta = TWIN_META[twin];
        const o = meta.orb;
        return (
          <button
            key={twin}
            onClick={() => onSelect?.(twin)}
            className="flex flex-col items-center gap-3"
            aria-label={`${meta.label} twin, weight ${weight.toFixed(2)}`}
          >
            <span
              className="rounded-full"
              style={{
                width: size,
                height: size,
                background: `
                  radial-gradient(circle at 32% 26%, rgba(255,255,255,0.9), transparent 38%),
                  radial-gradient(circle at 70% 75%, ${o.outer}, transparent 60%),
                  radial-gradient(circle at 50% 55%, ${o.core}, ${o.mid} 55%, #060611 92%)`,
                boxShadow: `inset 0 0 18px rgba(255,255,255,0.15), inset 0 -10px 26px rgba(0,0,0,0.45), 0 0 24px ${o.glow}, 0 0 70px ${o.glow}`,
                animation: "orb-pulse 6s ease-in-out infinite",
              }}
            />
            <span className="font-display text-body text-ink-soft">{meta.label}</span>
          </button>
        );
      })}
    </div>
  );
}
