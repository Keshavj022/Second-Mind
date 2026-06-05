const TWIN_FOR_SIGNAL = {
  workout_completed: "best",
  sleep_aligned_with_intention: "best",
  training_session: "best",
  intention_stated: "best",
  commit_made: "best",
  thought_written: "present",
  steps_recorded: "present",
  sleep_recorded: "present",
  tracks_played: "present",
  sleep_below_intention: "shadow",
  late_night_listening: "shadow",
  intention_at_risk: "shadow",
};

const TWIN_COLOR = { best: "var(--best)", present: "var(--present)", shadow: "var(--shadow)" };

/** One piece of evidence with its signal_kind and count. */
export function SignalChip({ kind, count }) {
  const twin = TWIN_FOR_SIGNAL[kind];
  const color = twin ? TWIN_COLOR[twin] : "var(--ink-faint)";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-caption"
      style={{ borderColor: `color-mix(in srgb, ${color} 35%, transparent)`, color: "var(--ink-soft)" }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {kind}
      {count !== undefined && <span className="tabular text-ink-faint">×{count}</span>}
    </span>
  );
}
