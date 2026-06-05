"use client";

import { MOODS } from "./mood";

/**
 * Auto-detected MOOD chips (STATE 2). Purely visual: `active` is the locally-detected
 * mood from the draft text. "heavy" flips to the Shadow-red gradient; everything else
 * uses the inflect→present gradient, matching the Capture-Flow mockup.
 */
export function MoodChips({ active }) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.2em] text-ink-faint">
        <span>mood · auto-detected</span>
        <b className="font-medium text-ink-soft">{active ?? "—"}</b>
      </div>
      <div className="flex gap-2">
        {MOODS.map((mood) => {
          const isActive = mood === active;
          const heavy = isActive && mood === "heavy";
          return (
            <div
              key={mood}
              className="flex-1 rounded-[14px] border px-1.5 py-[9px] text-center font-display text-[11px] font-medium lowercase transition-colors duration-300"
              style={
                heavy
                  ? {
                      color: "#fff",
                      background:
                        "linear-gradient(180deg, rgba(196,85,77,0.85), rgba(122,47,43,0.6))",
                      borderColor: "rgba(255,255,255,0.18)",
                      boxShadow:
                        "inset 0 1px 0 rgba(255,255,255,0.2), 0 0 16px rgba(196,85,77,0.4)",
                    }
                  : isActive
                    ? {
                        color: "#061018",
                        background:
                          "linear-gradient(180deg, rgba(184,224,163,0.9), rgba(127,185,212,0.4))",
                        borderColor: "rgba(255,255,255,0.18)",
                        boxShadow:
                          "inset 0 1px 0 rgba(255,255,255,0.4), 0 0 16px rgba(127,185,212,0.35)",
                      }
                    : {
                        color: "var(--ink-soft)",
                        background: "var(--surface-2)",
                        borderColor: "var(--mist)",
                      }
              }
            >
              {mood}
            </div>
          );
        })}
      </div>
    </div>
  );
}
