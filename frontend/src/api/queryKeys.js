/** Centralized TanStack Query keys (single source of truth for cache identity). */
export const qk = {
  health: ["health"],

  twins: ["twins"],
  twin: (name) => ["twins", name],
  twinTrajectory: (name, days) => ["twins", name, "trajectory", days],

  thoughts: (params) => ["thoughts", params ?? {}],
  thought: (id) => ["thoughts", id],

  sources: ["sources"],
  catalog: (includeColumns) => ["insights", "catalog", includeColumns],

  synthesisRuns: (limit) => ["synthesis", "runs", limit],
  synthesisRun: (id) => ["synthesis", "runs", id],
  lastQueries: ["insights", "last-queries"],
  today: ["insights", "today"],

  mindMap: ["onboarding", "mind-map"],
  personalityItems: ["onboarding", "personality", "items"],
  valuesItems: ["onboarding", "values", "items"],
};
