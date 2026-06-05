"use client";

import { useId, useMemo } from "react";

/**
 * The glowing 7-day trajectory curve for the twin detail page.
 *
 * Renders a smooth gradient line (twin accent -> inflect) over a faint area
 * fill, with one tappable node per day and a haloed "Today" node at the end.
 * Driven by the twin's literal-hex palette so SVG gradients resolve (CSS vars
 * don't work inside <linearGradient> stops).
 *
 * Props:
 *  - accent / inflect: literal hex strings (from TWIN_META[name].orb)
 *  - points: [{ label, weight, date, isToday }] ordered W..Today (>= 1)
 *  - selectedIndex / onSelect: tap-to-select day interaction
 *  - reduced: when true, suppress the pulse/halo animation
 */
const VW = 320;
const VH = 110;
const PAD_X = 16;
const PAD_TOP = 18;
const PAD_BOTTOM = 26;

function buildPath(coords) {
  if (coords.length === 0) return "";
  if (coords.length === 1) {
    const [p] = coords;
    return `M ${p.x},${p.y}`;
  }
  // Catmull-Rom -> cubic Bézier for a smooth, organic line.
  let d = `M ${coords[0].x},${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i - 1] ?? coords[i];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return d;
}

export function TrajectoryCurve({
  accent = "#7fb9d4",
  inflect = "#a8d4e8",
  points = [],
  selectedIndex,
  onSelect,
  reduced = false,
}) {
  const uid = useId().replace(/[:]/g, "");

  const { coords, linePath, areaPath } = useMemo(() => {
    const n = points.length;
    if (n === 0) return { coords: [], linePath: "", areaPath: "" };

    const weights = points.map((p) => Number(p.weight ?? 0));
    const min = Math.min(...weights);
    const max = Math.max(...weights);
    const span = max - min || 1;
    const usableX = VW - PAD_X * 2;
    const usableY = VH - PAD_TOP - PAD_BOTTOM;

    const c = points.map((p, i) => {
      const x = n === 1 ? VW / 2 : PAD_X + (usableX * i) / (n - 1);
      const norm = (Number(p.weight ?? 0) - min) / span; // 0..1, higher weight = up
      const y = PAD_TOP + usableY * (1 - norm);
      return { x, y };
    });

    const line = buildPath(c);
    const last = c[c.length - 1];
    const first = c[0];
    const area = `${line} L ${last.x.toFixed(2)},${VH} L ${first.x.toFixed(2)},${VH} Z`;
    return { coords: c, linePath: line, areaPath: area };
  }, [points]);

  if (points.length === 0) {
    return <p className="px-3 py-6 text-center text-caption text-ink-faint">No trajectory yet.</p>;
  }

  return (
    <svg
      viewBox={`0 0 ${VW} ${VH}`}
      preserveAspectRatio="none"
      className="block w-full"
      style={{ height: 120, overflow: "visible" }}
      role="img"
      aria-label="7-day trajectory curve"
    >
      <defs>
        <linearGradient id={`curve-${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor={inflect} stopOpacity="0.25" />
          <stop offset="0.35" stopColor={accent} stopOpacity="0.85" />
          <stop offset="1" stopColor={inflect} stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`fill-${uid}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={accent} stopOpacity="0.18" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`halo-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={accent} stopOpacity="0.55" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <filter id={`glow-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <path d={areaPath} fill={`url(#fill-${uid})`} opacity="0.65" />
      <path
        d={linePath}
        stroke={`url(#curve-${uid})`}
        strokeWidth="2.2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#glow-${uid})`}
      />

      {coords.map((c, i) => {
        const p = points[i];
        const isToday = Boolean(p.isToday) || i === coords.length - 1;
        const isSelected = i === selectedIndex;
        return (
          <g key={i}>
            {isToday && (
              <>
                <circle cx={c.x} cy={c.y} r="22" fill={`url(#halo-${uid})`}>
                  {!reduced && (
                    <animate
                      attributeName="opacity"
                      values="0.55;1;0.55"
                      dur="2.4s"
                      repeatCount="indefinite"
                    />
                  )}
                </circle>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="11"
                  fill="none"
                  stroke={inflect}
                  strokeWidth="0.8"
                  opacity="0.5"
                />
                <circle cx={c.x} cy={c.y} r="6" fill={accent} filter={`url(#glow-${uid})`} />
                <circle cx={c.x} cy={c.y} r="3" fill="#ffffff" />
              </>
            )}
            {!isToday && (
              <circle
                cx={c.x}
                cy={c.y}
                r={isSelected ? 5 : 3.5}
                fill={inflect}
                opacity={isSelected ? 1 : 0.55 + (i / coords.length) * 0.3}
                filter={isSelected ? `url(#glow-${uid})` : undefined}
              />
            )}
            {/* generous tap target */}
            <circle
              cx={c.x}
              cy={c.y}
              r="18"
              fill="transparent"
              style={{ cursor: "pointer" }}
              onClick={() => onSelect?.(i)}
            >
              <title>{p.label}</title>
            </circle>
          </g>
        );
      })}
    </svg>
  );
}
