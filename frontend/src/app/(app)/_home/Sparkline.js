"use client";

import { useId } from "react";

const STOPS = {
  best: { from: "#b8e0a3", fromOp: 0.5, to: "#f5c563", drop: "rgba(245,197,99,0.55)" },
  present: { from: "#a8d4e8", fromOp: 0.5, to: "#7fb9d4", drop: "rgba(127,185,212,0.55)" },
  shadow: { from: "#7a2f2b", fromOp: 0.4, to: "#c4554d", drop: "rgba(196,85,77,0.5)" },
};

const W = 130;
const H = 28;
const PAD = 4;

/**
 * A 7-day weight sparkline rendered as an SVG, matching the Dashboard mockup.
 * Points come from a twin's trajectory snapshots (`{ weight }[]`); if there are
 * fewer than two real points we draw a flat baseline (never invented motion).
 */
export function Sparkline({ twin, points }) {
  const gradId = useId();
  const stop = STOPS[twin] ?? STOPS.present;

  const values = (points ?? [])
    .map((p) => (typeof p === "number" ? p : Number(p?.weight)))
    .filter((v) => Number.isFinite(v));

  let d;
  if (values.length < 2) {
    // No real history → an honest flat line at mid-height.
    const y = H / 2;
    d = `M${PAD},${y} L${W - PAD},${y}`;
  } else {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const stepX = (W - PAD * 2) / (values.length - 1);
    d = values
      .map((v, i) => {
        const x = PAD + i * stepX;
        // invert: higher weight → higher on screen (smaller y)
        const y = PAD + (1 - (v - min) / span) * (H - PAD * 2);
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }

  return (
    <svg
      className="h-7 w-[130px]"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={gradId} x1="0" x2="1">
          <stop offset="0" stopColor={stop.from} stopOpacity={stop.fromOp} />
          <stop offset="1" stopColor={stop.to} stopOpacity="1" />
        </linearGradient>
      </defs>
      <path
        d={d}
        stroke={`url(#${gradId})`}
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ filter: `drop-shadow(0 0 3px ${stop.drop})` }}
      />
    </svg>
  );
}
