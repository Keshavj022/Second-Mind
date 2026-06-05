"use client";

import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const TWIN_HEX = { best: "#f5c563", present: "#7fb9d4", shadow: "#c4554d" };

/** 7-day weight trajectory. Minimal: area in the twin accent, hover only. */
export function TrajectoryChart({ twin, snapshots }) {
  const color = TWIN_HEX[twin] ?? "#9aa1b2";
  const data = (snapshots ?? []).map((s, i) => ({
    i,
    weight: Number((s.weight ?? 0).toFixed(3)),
    date: s.synthesized_at?.slice(5, 10) ?? String(i),
  }));

  if (data.length === 0) {
    return <p className="text-caption text-ink-faint">No trajectory yet.</p>;
  }

  return (
    <div className="h-40 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={`grad-${twin}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.4} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" hide />
          <YAxis domain={[0, 1]} hide />
          <Tooltip
            cursor={{ stroke: "var(--mist)" }}
            contentStyle={{
              background: "var(--deep)",
              border: "1px solid var(--mist)",
              borderRadius: 8,
              fontSize: 12,
              color: "var(--ink)",
            }}
            labelStyle={{ color: "var(--ink-faint)" }}
          />
          <Area
            type="monotone"
            dataKey="weight"
            stroke={color}
            strokeWidth={2}
            fill={`url(#grad-${twin})`}
            animationDuration={600}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
