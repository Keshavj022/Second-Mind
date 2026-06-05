import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "../client";
import { qk } from "../queryKeys";

async function fetchHealth() {
  const res = await fetch(`${API_BASE}/healthz`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`healthz ${res.status}`);
  return res.json();
}

/** Backend health, polled every 15s. Drives the top-bar status dot + offline detection. */
export function useHealth() {
  return useQuery({
    queryKey: qk.health,
    queryFn: fetchHealth,
    refetchInterval: 15_000,
    staleTime: 10_000,
    retry: false,
  });
}
