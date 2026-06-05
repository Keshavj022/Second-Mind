"use client";

import { useHealth } from "@/api/hooks/useHealth";

/** Top-bar status dot. green=ok, amber=degraded, red=unreachable. */
export function HealthIndicator() {
  const { data, isError } = useHealth();

  let color = "var(--warning)";
  let label = "Backend degraded";
  if (isError || !data) {
    color = "var(--danger)";
    label = "Backend unreachable";
  } else if (data.status === "ok") {
    color = "var(--positive)";
    label = "All systems nominal";
  } else {
    const parts = [];
    if (!data.database) parts.push("database");
    if (!data.coral_session) parts.push("Coral");
    if (!data.llm?.configured) parts.push("LLM");
    label = parts.length ? `Degraded: ${parts.join(", ")} offline` : "Backend degraded";
  }

  return (
    <span
      className="inline-flex items-center gap-2 text-caption text-ink-faint"
      title={label}
      role="status"
      aria-label={label}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
        aria-hidden
      />
    </span>
  );
}
