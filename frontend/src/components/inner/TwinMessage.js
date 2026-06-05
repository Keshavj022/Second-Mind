import { TWIN_META, momentumPhrase } from "@/lib/twins";
import { SchemaBadge } from "@/components/ui/Pill";

/** A twin's todays_message in display type, with its citation chips. */
export function TwinMessage({ twin, state, onInspect }) {
  const meta = TWIN_META[twin];
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="flex items-center gap-2">
        <span
          className="h-2 w-2 rounded-full"
          style={{ background: meta.base, boxShadow: `0 0 8px ${meta.base}` }}
          aria-hidden
        />
        <span className="text-caption uppercase tracking-wider" style={{ color: meta.base }}>
          {meta.label}
        </span>
      </div>

      {state ? (
        <>
          <p className="max-w-2xl font-display text-display leading-relaxed text-ink">
            {state.todays_message}
          </p>
          <div className="flex items-center gap-3 text-caption text-ink-faint">
            <span className="tabular">weight {state.weight?.toFixed(2)}</span>
            <span>·</span>
            <span>{momentumPhrase(state.momentum)}</span>
          </div>
          {state.citations?.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {state.citations.slice(0, 5).map((c, i) =>
                c.source ? <SchemaBadge key={i} schema={c.source} /> : null,
              )}
            </div>
          )}
          {onInspect && (
            <button
              onClick={onInspect}
              className="text-caption text-ink-faint underline-offset-4 hover:text-ink-soft hover:underline"
            >
              view full evidence
            </button>
          )}
        </>
      ) : (
        <p className="max-w-xl font-display text-display leading-relaxed text-ink-faint">
          {meta.label} hasn&apos;t spoken yet. Run a synthesis to let it read the last day of your life.
        </p>
      )}
    </div>
  );
}
