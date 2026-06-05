"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { useRunSynthesis, useSynthesisRun, useSynthesisRuns } from "@/api/hooks/useSynthesis";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SchemaBadge } from "@/components/ui/Pill";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { RunListItem } from "@/components/operator/RunListItem";
import { SqlBlock } from "@/components/operator/SqlBlock";
import { useTransparencyStore } from "@/store/transparencyStore";
import { durationMs } from "@/lib/format";
import { TWIN_META } from "@/lib/twins";

const TWINS = ["best", "present", "shadow"];

/** Two-pane synthesis history + run detail. `runId` is the URL-selected run (optional). */
export function SynthesisView({ runId }) {
  const router = useRouter();
  const { data: runs, isPending, isError, error, refetch } = useSynthesisRuns(30);
  const runSynthesis = useRunSynthesis();

  const selectedId = runId ?? runs?.[0]?.id ?? null;

  function runNow() {
    runSynthesis.mutate(undefined, {
      onSuccess: (r) => router.push(`/synthesis/${r.run_id}`),
    });
  }

  return (
    <div className="container-operator grid grid-cols-1 gap-6 py-8 lg:grid-cols-[340px_1fr]">
      <aside className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h1 className="text-heading font-medium text-ink">Synthesis</h1>
          <Button size="sm" disabled={runSynthesis.isPending} onClick={runNow}>
            <Play size={14} />
            {runSynthesis.isPending ? "Running…" : "Run now"}
          </Button>
        </div>
        {runSynthesis.isError && <ErrorState error={runSynthesis.error} />}

        {isPending ? (
          <LoadingState mode="operator" />
        ) : isError ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : !runs || runs.length === 0 ? (
          <EmptyState
            title="No synthesis runs yet"
            description="Run synthesis to compute the twins from the last window of behavior."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {runs.map((r) => (
              <RunListItem
                key={r.id}
                run={r}
                selected={r.id === selectedId}
                onSelect={() => router.push(`/synthesis/${r.id}`)}
              />
            ))}
          </div>
        )}
      </aside>

      <section>
        {selectedId ? (
          <RunDetail runId={selectedId} />
        ) : (
          <EmptyState
            title="Select a run"
            description="Pick a synthesis run on the left to see the SQL, evidence, and twin messages it produced."
            action={
              <Button disabled={runSynthesis.isPending} onClick={runNow}>
                Run synthesis now
              </Button>
            }
          />
        )}
      </section>
    </div>
  );
}

function RunDetail({ runId }) {
  const { data: run, isPending, isError, error, refetch } = useSynthesisRun(runId);
  const record = useTransparencyStore((s) => s.record);

  // Record (not auto-open) this run's SQL so `?` reveals it.
  useEffect(() => {
    const best = run?.queries?.best;
    if (best) {
      record({
        title: "Synthesis run",
        explanation:
          "Each twin's state came from one cross-source Coral SQL query over the window below.",
        sql: best.sql,
        sources: run.sources_used,
        rowCount: best.row_count,
        durationMs: best.duration_ms,
        twin: "best",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.id]);

  if (isPending) return <LoadingState mode="operator" />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!run) return <EmptyState title="Run not found" />;

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="text-caption text-ink-faint">
          Window{" "}
          <span className="text-ink-soft">
            {run.window_start?.slice(0, 16)} → {run.window_end?.slice(0, 16)}
          </span>{" "}
          · {durationMs(run.duration_ms)}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(run.sources_used ?? []).map((s) => (
            <SchemaBadge key={s} schema={s} />
          ))}
        </div>
      </Card>

      {run.error && <ErrorState error={{ message: run.error }} />}

      {TWINS.map((twin) => {
        const q = run.queries?.[twin];
        if (!q) return null;
        return (
          <Card key={twin} className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-body font-medium" style={{ color: TWIN_META[twin].base }}>
                {TWIN_META[twin].label}
              </h3>
              <div className="flex items-center gap-3 text-caption text-ink-faint tabular">
                <span>{q.row_count} rows</span>
                <span>{durationMs(q.duration_ms)}</span>
                {q.fallback && (
                  <span className="text-warning" title="The combined query fell back to per-source queries">
                    per-source
                  </span>
                )}
              </div>
            </div>
            <SqlBlock sql={q.sql} />
            <div className="flex flex-wrap items-center gap-1.5">
              {(q.sources ?? []).map((s) => (
                <SchemaBadge key={s} schema={s} />
              ))}
              <span className="ml-1 text-caption text-ink-faint">
                {q.row_count} evidence row{q.row_count === 1 ? "" : "s"} →{" "}
                <span style={{ color: TWIN_META[twin].base }}>{TWIN_META[twin].label}</span> weight
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
