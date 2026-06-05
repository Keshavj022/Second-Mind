"use client";

import { useState } from "react";
import { useCatalog } from "@/api/hooks/useSources";
import { useLastQueries, useRunSql } from "@/api/hooks/useInsights";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SchemaBadge } from "@/components/ui/Pill";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { CatalogTree } from "@/components/operator/CatalogTree";
import { SqlBlock } from "@/components/operator/SqlBlock";
import { DataTable } from "@/components/operator/DataTable";
import { ApiError } from "@/api/client";
import { durationMs } from "@/lib/format";
import { cn } from "@/lib/cn";

const TABS = [
  ["recent", "Recent queries"],
  ["catalog", "Catalog"],
  ["playground", "SQL playground"],
];

export default function InspectorPage() {
  const [tab, setTab] = useState("recent");
  return (
    <div className="container-operator py-8">
      <header className="mb-6">
        <h1 className="text-heading font-medium text-ink">Inspector</h1>
        <p className="text-caption text-ink-faint">
          The Coral story: recent queries, the live catalog, and a SQL playground.
        </p>
      </header>

      <div className="mb-4 flex gap-2">
        {TABS.map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-caption transition-colors",
              tab === t ? "bg-veil text-ink" : "text-ink-faint hover:bg-veil/60 hover:text-ink-soft",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "recent" && <RecentQueries />}
      {tab === "catalog" && <CatalogTab />}
      {tab === "playground" && <SqlPlayground />}
    </div>
  );
}

function RecentQueries() {
  const { data, isPending, isError, error, refetch } = useLastQueries();
  if (isPending) return <LoadingState mode="operator" />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data || data.queries.length === 0) {
    return (
      <EmptyState
        title="No queries yet"
        description="Run a synthesis (Synthesis → Run now) to populate the last-queries feed."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {data.queries.map((q, i) => (
        <Card key={i} className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between">
            <span className="text-body font-medium capitalize text-ink">{q.twin}</span>
            <div className="flex items-center gap-3 text-caption text-ink-faint tabular">
              <span>{q.row_count} rows</span>
              <span>{durationMs(q.duration_ms)}</span>
            </div>
          </div>
          <SqlBlock sql={q.sql} />
          <div className="flex flex-wrap gap-1.5">
            {(q.sources ?? []).map((s) => (
              <SchemaBadge key={s} schema={s} />
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

function CatalogTab() {
  const [filter, setFilter] = useState("");
  const { data, isPending, isError, error, refetch } = useCatalog(false);
  return (
    <div className="flex flex-col gap-3">
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter schemas and tables…"
        aria-label="Filter schemas and tables"
        className="glass-pill w-full max-w-sm !rounded-lg bg-void/40 px-3 py-2 font-mono text-caption text-ink placeholder:text-ink-ghost"
      />
      {isPending ? (
        <LoadingState mode="operator" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : data ? (
        <CatalogTree catalog={data} filter={filter} />
      ) : null}
    </div>
  );
}

function SqlPlayground() {
  const [sql, setSql] = useState("SELECT * FROM coral.tables LIMIT 10");
  const runSql = useRunSql();
  const forbidden = runSql.error instanceof ApiError && runSql.error.status === 403;

  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={sql}
        onChange={(e) => setSql(e.target.value)}
        rows={5}
        aria-label="SQL query"
        className="glass-pill w-full !rounded-lg bg-void/40 p-3 font-mono text-mono text-ink-soft"
        spellCheck={false}
      />
      <div>
        <Button size="sm" disabled={runSql.isPending} onClick={() => runSql.mutate(sql)}>
          {runSql.isPending ? "Running…" : "Run query"}
        </Button>
      </div>
      {runSql.isError &&
        (forbidden ? (
          <EmptyState
            title="SQL playground is disabled"
            description="Restart the backend with ALLOW_DEBUG_SQL=true to enable arbitrary read-only SQL."
          />
        ) : (
          <ErrorState error={runSql.error} />
        ))}
      {runSql.data && (
        <div>
          <p className="mb-2 text-caption text-ink-faint">{runSql.data.row_count} rows</p>
          <DataTable rows={runSql.data.rows} />
        </div>
      )}
    </div>
  );
}
