"use client";

import { useThoughts } from "@/api/hooks/useThoughts";

const DOTS = [
  { name: "best", color: "var(--best)" },
  { name: "present", color: "var(--present)" },
  { name: "shadow", color: "var(--shadow)" },
];

function relativeTime(iso) {
  if (!iso) return null;
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return null;
  const diffMs = Date.now() - then.getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

/**
 * "Today's reflection" glass card: the user's most recent thought as a
 * blockquote, plus "read by" best/present/shadow colored dots. A witness-only
 * thought shows the same — it was still stored and still feeds synthesis — but
 * no twin "read by" claim is implied beyond the static legend. Renders nothing
 * until there's a real thought (no fabricated copy).
 */
export function ReflectionCard() {
  const { data: thoughts } = useThoughts({ limit: 1 });
  const latest = Array.isArray(thoughts) ? thoughts[0] : null;
  if (!latest?.content) return null;

  const when = relativeTime(latest.created_at);

  return (
    <div className="glass relative overflow-hidden px-5 pb-5 pt-5">
      <div className="mb-3.5 flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-ghost">
          Today&apos;s reflection
        </span>
        {when && (
          <span className="font-mono text-[10px] tracking-[0.08em] text-ink-faint">{when}</span>
        )}
      </div>

      <blockquote className="m-0 font-display text-[17px] font-light leading-[1.42] tracking-[-0.01em] text-ink">
        <span className="mr-0.5 text-[22px] leading-[0] text-ink-ghost" aria-hidden>
          &ldquo;
        </span>
        {latest.content}
      </blockquote>

      <div className="mt-4 flex items-center gap-2 border-t border-dashed border-mist pt-3.5">
        <span className="mr-auto font-mono text-[9px] uppercase tracking-[0.18em] text-ink-ghost">
          read by
        </span>
        {DOTS.map((d) => (
          <span
            key={d.name}
            title={d.name}
            className="h-2 w-2 rounded-full"
            style={{ background: d.color, boxShadow: `0 0 8px ${d.color}` }}
          />
        ))}
      </div>
    </div>
  );
}
