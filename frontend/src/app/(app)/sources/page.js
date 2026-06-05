"use client";

import { useMemo, useRef, useState } from "react";
import { Plug, Unplug, Upload } from "lucide-react";
import {
  useConnectSource,
  useDisconnectSource,
  useImportAppleHealth,
  useSources,
} from "@/api/hooks/useSources";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SchemaBadge } from "@/components/ui/Pill";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingState } from "@/components/shared/LoadingState";
import { cn } from "@/lib/cn";

const FILTERS = ["all", "connected", "disconnected", "required"];

export default function SourcesPage() {
  const { data, isPending, isError, error, refetch } = useSources();
  const [filter, setFilter] = useState("all");

  const sources = data?.sources ?? [];
  const filtered = useMemo(() => {
    switch (filter) {
      case "connected":
        return sources.filter((s) => s.connected);
      case "disconnected":
        return sources.filter((s) => !s.connected);
      case "required":
        return sources.filter((s) => s.required);
      default:
        return sources;
    }
  }, [sources, filter]);

  return (
    <div className="container-operator py-8">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-heading font-medium text-ink">Sources</h1>
          <p className="text-caption text-ink-faint">
            The read-only Coral schemas that feed the cross-source JOIN.{" "}
            {data && (
              <span className={data.required_connected ? "text-positive" : "text-warning"}>
                {data.required_connected
                  ? "All required sources connected."
                  : "Connect the required sources to enable synthesis."}
              </span>
            )}
          </p>
        </div>
      </header>

      <div className="mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-full px-3 py-1 text-caption capitalize transition-colors",
              filter === f ? "bg-veil text-ink" : "text-ink-faint hover:bg-veil/60 hover:text-ink-soft",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {isPending ? (
        <LoadingState mode="operator" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No sources match this filter." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((s) => (
            <SourceCard key={s.name} source={s} />
          ))}
        </div>
      )}
    </div>
  );
}

function SourceCard({ source }) {
  const connect = useConnectSource();
  const disconnect = useDisconnectSource();
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const isAppleHealth = source.name === "apple_health";
  const statusColor = source.connected ? "var(--positive)" : "var(--ink-ghost)";

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: statusColor, boxShadow: `0 0 6px ${statusColor}` }}
              aria-hidden
            />
            <span className="sr-only">{source.connected ? "connected" : "disconnected"}</span>
            <span className="text-body font-medium text-ink">{source.display_name}</span>
            {source.required && (
              <span className="rounded bg-veil px-1.5 py-0.5 text-[0.7rem] uppercase tracking-wide text-ink-faint">
                required
              </span>
            )}
          </div>
          <p className="text-caption text-ink-faint">{source.description}</p>
        </div>
        <SchemaBadge schema={source.name} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span className="text-[0.7rem] uppercase tracking-wide text-ink-ghost">{source.group}</span>
        {(source.tables ?? []).slice(0, 6).map((t) => (
          <span key={t} className="rounded bg-veil/60 px-1.5 py-0.5 font-mono text-[0.7rem] text-ink-faint">
            {t}
          </span>
        ))}
      </div>

      {isAppleHealth && <AppleHealthImport />}

      <div className="flex items-center gap-2">
        {source.connected ? (
          confirmingDisconnect ? (
            <>
              <Button
                variant="danger"
                size="sm"
                disabled={disconnect.isPending}
                onClick={() => {
                  disconnect.mutate(source.name);
                  setConfirmingDisconnect(false);
                }}
              >
                <Unplug size={14} />
                {disconnect.isPending ? "Disconnecting…" : "Confirm"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disconnect.isPending}
                onClick={() => setConfirmingDisconnect(false)}
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              disabled={disconnect.isPending}
              onClick={() => setConfirmingDisconnect(true)}
            >
              <Unplug size={14} />
              {disconnect.isPending ? "Disconnecting…" : "Disconnect"}
            </Button>
          )
        ) : (
          <Button
            variant="primary"
            size="sm"
            disabled={connect.isPending}
            onClick={() => connect.mutate({ name: source.name })}
          >
            <Plug size={14} />
            {connect.isPending ? "Connecting…" : "Connect"}
          </Button>
        )}
        {source.env_vars?.length > 0 && (
          <span className="font-mono text-[0.7rem] text-ink-ghost">
            needs {source.env_vars.join(", ")}
          </span>
        )}
      </div>

      {(connect.isError || disconnect.isError) && (
        <p className="text-caption text-[var(--danger)]">
          {(connect.error ?? disconnect.error)?.message}
        </p>
      )}
    </Card>
  );
}

function AppleHealthImport() {
  const importer = useImportAppleHealth();
  const inputRef = useRef(null);

  return (
    <div className="rounded-lg border border-dashed border-mist bg-void/50 p-3">
      <p className="mb-2 text-caption text-ink-faint">
        Export from iPhone: Health → profile →{" "}
        <span className="text-ink-soft">Export All Health Data</span> → upload the{" "}
        <span className="font-mono">export.zip</span> below.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".zip"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) importer.mutate(file);
        }}
      />
      <Button variant="outline" size="sm" disabled={importer.isPending} onClick={() => inputRef.current?.click()}>
        <Upload size={14} />
        {importer.isPending ? "Importing…" : "Upload export.zip"}
      </Button>
      {importer.isSuccess && <p className="mt-2 text-caption text-positive">Imported.</p>}
      {importer.isError && (
        <p className="mt-2 text-caption text-[var(--danger)]">{importer.error?.message}</p>
      )}
    </div>
  );
}
