import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import { qk } from "../queryKeys";

export function usePersonalityItems() {
  return useQuery({
    queryKey: qk.personalityItems,
    staleTime: Infinity,
    queryFn: () => api.get("/onboarding/personality/items"),
  });
}

export function useValuesItems() {
  return useQuery({
    queryKey: qk.valuesItems,
    staleTime: Infinity,
    queryFn: () => api.get("/onboarding/values/items"),
  });
}

/** Mind map; null until identity is submitted — used to detect "needs onboarding".
 *  `enabled` lets the auth gate hold the query until the visitor is signed in.
 *
 *  The mind map only changes when onboarding is (re)done — which explicitly invalidates
 *  this key — so it's cached for the session and does NOT refetch on every mount. Without
 *  this, two observers (AppShell + Settings) in an error state (e.g. backend offline) would
 *  thrash refetch-on-mount and wedge the gate's loading branch. */
export function useMindMap({ enabled = true } = {}) {
  return useQuery({
    queryKey: qk.mindMap,
    retry: false,
    enabled,
    staleTime: 5 * 60_000,
    refetchOnMount: false,
    queryFn: () => api.get("/onboarding/mind-map", { allow404: true }),
  });
}

export function useSubmitDemographics() {
  return useMutation({
    mutationFn: (body) => api.post("/onboarding/demographics", body),
  });
}

export function useSubmitPersonality() {
  return useMutation({
    mutationFn: (body) => api.post("/onboarding/personality", body),
  });
}

export function useSubmitValues() {
  return useMutation({
    mutationFn: (body) => api.post("/onboarding/values", body),
  });
}

export function useSubmitIdentity() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body) => api.post("/onboarding/identity", body),
    onSuccess: () => client.invalidateQueries({ queryKey: qk.mindMap }),
  });
}

export function useCompleteOnboarding() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/onboarding/complete"),
    onSuccess: () => client.invalidateQueries({ queryKey: qk.mindMap }),
  });
}
