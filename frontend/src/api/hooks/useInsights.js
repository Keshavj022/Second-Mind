import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../client";
import { qk } from "../queryKeys";

/** The SQL behind the latest synthesis — feeds the transparency drawer + insights feed. */
export function useLastQueries() {
  return useQuery({
    queryKey: qk.lastQueries,
    queryFn: () => api.get("/insights/last-queries"),
  });
}

/**
 * Today's lived-behavior metrics (sleep / screen / steps / energy / workouts).
 * Shape: { date, sources: string[], metrics: [{ key, label, value, unit, display, source, real }] }.
 * Some metrics are real (e.g. from an Apple Health import); others are seeded demo data,
 * flagged via `real`. Polled every 60s so the dashboard pills stay reasonably fresh.
 */
export function useToday() {
  return useQuery({
    queryKey: qk.today,
    queryFn: () => api.get("/insights/today"),
    refetchInterval: 60_000,
    staleTime: 45_000,
  });
}

/** Dev/debug SQL console. 403 unless the backend runs with ALLOW_DEBUG_SQL=true. */
export function useRunSql() {
  return useMutation({
    mutationFn: (sql) => api.post("/insights/sql", { sql }),
  });
}
