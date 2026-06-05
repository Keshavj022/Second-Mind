import { useQuery } from "@tanstack/react-query";
import { api } from "../client";
import { qk } from "../queryKeys";

/** All three twins; polled every 30s. */
export function useTwins() {
  return useQuery({
    queryKey: qk.twins,
    queryFn: () => api.get("/twins"),
    refetchInterval: 30_000,
    staleTime: 20_000,
  });
}

export function useTwin(name, enabled = true) {
  return useQuery({
    queryKey: qk.twin(name),
    enabled,
    // 404 = this twin has no state yet (no synthesis run); treat as null, not an error.
    queryFn: () => api.get(`/twins/${name}`, { allow404: true }),
    refetchInterval: 30_000,
  });
}

export function useTwinTrajectory(name, days = 7, enabled = true) {
  return useQuery({
    queryKey: qk.twinTrajectory(name, days),
    enabled,
    queryFn: () => api.get(`/twins/${name}/trajectory`, { query: { days }, allow404: true }),
  });
}
