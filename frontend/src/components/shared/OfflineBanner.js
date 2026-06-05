"use client";

import { useHealth } from "@/api/hooks/useHealth";
import { API_BASE } from "@/api/client";

/** Global banner when the backend is unreachable; auto-clears when /healthz returns. */
export function OfflineBanner() {
  const { isError, isLoading } = useHealth();
  if (!isError || isLoading) return null;
  return (
    <div className="bg-[var(--danger)]/15 px-4 py-2 text-center text-caption text-ink">
      Backend not reachable at <span className="font-mono text-ink-soft">{API_BASE}</span>. Retrying…
    </div>
  );
}
