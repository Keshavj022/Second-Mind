"use client";

/**
 * Three signal pills (Sleep / Screen / Steps) using .glass-pill with a per-pill
 * colored glow, matching the Dashboard mockup. Values come from the live
 * GET /insights/today endpoint — each metric carries a pre-formatted `display`
 * string (e.g. "7.3", "2.4", "4,625") and a `unit` ("h" | "kcal" | ""). We render
 * `display + unit` verbatim, falling back to an em dash ("—") when the value is null
 * or while loading/erroring.
 *
 * A faint indicator distinguishes real signals (a small live dot) from seeded demo
 * data (a quiet "seeded" mono tag), surfacing provenance without cluttering the pill.
 */

import { useToday } from "@/api/hooks/useInsights";

// The three primary pills, in display order, keyed by the metric `key` from the API.
const PILLS = [
  { key: "sleep", label: "Sleep", glow: "rgba(184,224,163,0.35)" }, // best-ish green
  { key: "screen", label: "Screen", glow: "rgba(127,185,212,0.32)" }, // present cyan
  { key: "steps", label: "Steps", glow: "rgba(245,197,99,0.28)" }, // gold
];

const DASH = "—";

/**
 * Pick a metric by key from the /insights/today payload.
 * @returns {{ display: string, unit: string, real: boolean } | null}
 */
function pickMetric(today, key) {
  const m = today?.metrics?.find((x) => x?.key === key);
  if (!m) return null;
  return {
    display: typeof m.display === "string" ? m.display : DASH,
    unit: typeof m.unit === "string" ? m.unit : "",
    real: Boolean(m.real),
  };
}

function Pill({ label, glow, metric, loading }) {
  const display = metric?.display ?? DASH;
  const unit = metric?.unit ?? "";
  const hasValue = !loading && display !== DASH && display !== "" && display != null;

  return (
    <div
      className="glass-pill relative overflow-hidden px-3 pb-3.5 pt-3"
      style={{
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05), 0 0 20px -8px " + glow,
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-55"
        style={{
          background: `radial-gradient(80px 60px at 80% 0%, ${glow}, transparent 70%)`,
        }}
      />

      {/* Header row: label + a subtle real/seeded provenance indicator. */}
      <div className="relative z-10 mb-1.5 flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-ghost">
          {label}
        </span>
        {hasValue && metric ? (
          metric.real ? (
            <span
              aria-hidden
              title="real signal"
              className="h-1.5 w-1.5 rounded-full"
              style={{ background: glow, boxShadow: `0 0 6px ${glow}` }}
            />
          ) : (
            <span
              title="seeded demo data"
              className="font-mono text-[8px] uppercase tracking-[0.16em] text-ink-faint"
            >
              seeded
            </span>
          )
        ) : null}
      </div>

      {/* Value. */}
      <div className="relative z-10 font-display text-[22px] font-light leading-none tracking-[-0.02em] text-ink tabular">
        {loading ? (
          <span
            aria-hidden
            className="inline-block h-[18px] w-12 animate-pulse rounded bg-[var(--surface-4)] align-middle"
          />
        ) : hasValue ? (
          <>
            {display}
            {unit ? (
              <small className="ml-0.5 font-mono text-[11px] font-normal text-ink-faint">
                {unit}
              </small>
            ) : null}
          </>
        ) : (
          <span className="text-ink-faint">{DASH}</span>
        )}
      </div>
    </div>
  );
}

// `twins` is still accepted for prop compatibility with the home page; today's
// lived-behavior metrics come from /insights/today, not from twin synthesis state.
export function SignalPills(/* { twins } */) {
  const { data: today, isLoading, isError } = useToday();
  const loading = isLoading;

  return (
    <div>
      {/* On error, surface a subtle note so the em-dash fallback isn't
          mistaken for genuinely-absent data. */}
      {isError ? (
        <p className="mb-2 text-caption text-[var(--danger)]">
          Couldn&apos;t load today&apos;s signals.
        </p>
      ) : null}
      <div className="grid grid-cols-3 gap-2">
        {PILLS.map((p) => (
          <Pill
            key={p.key}
            label={p.label}
            glow={p.glow}
            loading={loading}
            // On error, pass null so the pill falls back to "—".
            metric={isError ? null : pickMetric(today, p.key)}
          />
        ))}
      </div>
    </div>
  );
}
