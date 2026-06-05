"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Plug, Upload } from "lucide-react";
import { useConnectSource, useImportAppleHealth, useSources } from "@/api/hooks/useSources";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SchemaBadge } from "@/components/ui/Pill";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";

/**
 * Connect required sources to proceed; optional ones can wait. The backend handles OAuth
 * out-of-band; we poll GET /sources (60s hook) until connected.
 */
export default function ConnectSourcesPage() {
  const router = useRouter();
  const { data, isPending, isError, error, refetch } = useSources();

  const required = (data?.sources ?? []).filter((s) => s.required);
  const requiredConnected = data?.required_connected ?? false;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center text-center">
        <OnboardingOrb twin="present" height={170} />
        <h2 className="mt-2 font-display text-display-xl text-ink">Connect your life.</h2>
        <p className="mt-2 max-w-lg text-body-lg text-ink-faint">
          Your twins read real signals — code, sleep, what you read and listen to. Connect the
          required sources to begin. You can add the rest anytime.
        </p>
      </div>

      {isPending ? (
        <LoadingState mode="inner" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <div className="space-y-3">
          {required.map((s) => (
            <RequiredSourceRow key={s.name} source={s} />
          ))}
        </div>
      )}

      <div className="flex flex-col items-center gap-3">
        <Button
          variant="glow"
          size="xl"
          accent="var(--present)"
          className="w-full max-w-md"
          disabled={!requiredConnected}
          onClick={() => router.push("/onboarding/reveal")}
        >
          {requiredConnected ? "Continue →" : "Connect required sources to continue"}
        </Button>
        <button
          onClick={() => router.push("/onboarding/reveal")}
          className="text-caption text-ink-soft underline-offset-4 hover:text-ink hover:underline"
        >
          connect more later — skip to my twins
        </button>
      </div>
    </div>
  );
}

function RequiredSourceRow({ source }) {
  const connect = useConnectSource();
  const importer = useImportAppleHealth();
  const inputRef = useRef(null);
  const isAppleHealth = source.name === "apple_health";
  const statusColor = source.connected ? "var(--positive)" : "var(--ink-ghost)";

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: statusColor, boxShadow: `0 0 6px ${statusColor}` }}
          />
          <span className="text-body font-medium text-ink">{source.display_name}</span>
          <SchemaBadge schema={source.name} />
        </div>
        {source.connected ? (
          <span className="text-caption text-positive">connected</span>
        ) : isAppleHealth ? (
          <>
            <input
              ref={inputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importer.mutate(f);
              }}
            />
            <Button size="sm" disabled={importer.isPending} onClick={() => inputRef.current?.click()}>
              <Upload size={14} />
              {importer.isPending ? "Importing…" : "Upload export.zip"}
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            disabled={connect.isPending}
            onClick={() => connect.mutate({ name: source.name })}
          >
            <Plug size={14} />
            {connect.isPending ? "Connecting…" : "Connect"}
          </Button>
        )}
      </div>
      <p className="text-caption text-ink-faint">{source.description}</p>
      {!source.connected && (connect.isPending || importer.isPending) && (
        <p className="text-caption text-ink-ghost">
          Complete the connection in the terminal/browser tab that just opened — this will update
          automatically.
        </p>
      )}
      {(connect.isError || importer.isError) && (
        <p className="text-caption text-[var(--danger)]">
          {(connect.error ?? importer.error)?.message}
        </p>
      )}
    </Card>
  );
}
