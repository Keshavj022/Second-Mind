import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import { qk } from "../queryKeys";

export function useSynthesisRuns(limit = 20) {
  return useQuery({
    queryKey: qk.synthesisRuns(limit),
    queryFn: () => api.get("/synthesis/runs", { query: { limit } }),
  });
}

export function useSynthesisRun(id, enabled = true) {
  return useQuery({
    queryKey: qk.synthesisRun(id),
    enabled,
    queryFn: () => api.get(`/synthesis/runs/${id}`),
  });
}

/** The "refresh reality" action. Invalidates twins, insights, and run history. */
export function useRunSynthesis() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args) =>
      api.post("/synthesis/run", undefined, { query: { days_back: args?.daysBack ?? 1 } }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["twins"] });
      client.invalidateQueries({ queryKey: ["synthesis"] });
      client.invalidateQueries({ queryKey: qk.lastQueries });
    },
  });
}
