import { SchemaBadge } from "@/components/ui/Pill";
import { durationMs, relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";

export function RunListItem({ run, selected, onSelect }) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        "flex w-full flex-col gap-2 rounded-lg border p-3 text-left transition-colors",
        selected ? "border-haze bg-veil" : "border-mist hover:border-haze hover:bg-veil/50",
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-body text-ink">{relativeTime(run.created_at)}</span>
        {run.error ? (
          <span className="text-caption text-[var(--danger)]">error</span>
        ) : (
          <span className="text-caption text-positive">success</span>
        )}
      </div>
      <div className="flex items-center gap-3 text-caption text-ink-faint tabular">
        <span>{durationMs(run.duration_ms)}</span>
        <span>·</span>
        <span>
          {run.window_start?.slice(0, 10)} → {run.window_end?.slice(0, 10)}
        </span>
      </div>
      {run.sources_used?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {run.sources_used.map((s) => (
            <SchemaBadge key={s} schema={s} />
          ))}
        </div>
      )}
    </button>
  );
}
