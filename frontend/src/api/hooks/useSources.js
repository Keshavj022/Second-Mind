import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, uploadAppleHealth } from "../client";
import { qk } from "../queryKeys";

// The connect/disconnect endpoints return HTTP 200 with a {status, detail} body even on
// failure (e.g. "coral binary not found"). Treat a non-ok status as an error so the UI
// surfaces the real reason instead of silently doing nothing.
function assertOk(result, fallback) {
  const status = result?.status;
  if (status && status !== "ok" && status !== "connected" && status !== "disconnected") {
    throw new ApiError(result?.detail || fallback, 200, result);
  }
  return result;
}

/** All sources; polled every 60s. */
export function useSources() {
  return useQuery({
    queryKey: qk.sources,
    queryFn: () => api.get("/sources"),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function useCatalog(includeColumns = false, enabled = true) {
  return useQuery({
    queryKey: qk.catalog(includeColumns),
    enabled,
    queryFn: () =>
      api.get("/insights/catalog", { query: { include_columns: includeColumns } }),
  });
}

export function useConnectSource() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, inputs }) =>
      assertOk(
        await api.post(`/sources/${name}/connect`, { inputs: inputs ?? null }),
        `Could not connect ${name}.`,
      ),
    onSettled: () => client.invalidateQueries({ queryKey: qk.sources }),
  });
}

export function useDisconnectSource() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (name) => assertOk(await api.del(`/sources/${name}`), `Could not disconnect ${name}.`),
    onSettled: () => client.invalidateQueries({ queryKey: qk.sources }),
  });
}

export function useImportAppleHealth() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file) => uploadAppleHealth(file),
    onSettled: () => client.invalidateQueries({ queryKey: qk.sources }),
  });
}
