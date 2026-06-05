import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../client";
import { qk } from "../queryKeys";

const LIST_KEY = qk.thoughts();

export function useThoughts(params) {
  return useQuery({
    queryKey: qk.thoughts(params),
    queryFn: () => api.get("/thoughts", { query: params ?? {} }),
  });
}

export function useThought(id, enabled = true) {
  return useQuery({
    queryKey: qk.thought(id),
    enabled,
    queryFn: () => api.get(`/thoughts/${id}`),
  });
}

/**
 * Capture a thought with an optimistic insert into the history list.
 * The backend may mark it `witness_only` (no twin reply) — the caller respects that.
 */
export function useCreateThought() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (content) => api.post("/thoughts", { content }),
    onMutate: async (content) => {
      await client.cancelQueries({ queryKey: LIST_KEY });
      const previous = client.getQueryData(LIST_KEY);
      const optimistic = {
        id: `optimistic-${Date.now()}`,
        content,
        witness_only: false,
        mood_tag: null,
        created_at: new Date().toISOString(),
      };
      client.setQueryData(LIST_KEY, (old) => [optimistic, ...(old ?? [])]);
      return { previous };
    },
    onError: (_err, _content, ctx) => {
      if (ctx?.previous) client.setQueryData(LIST_KEY, ctx.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["thoughts"] }),
  });
}
