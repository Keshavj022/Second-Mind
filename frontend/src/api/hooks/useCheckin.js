import { useMutation } from "@tanstack/react-query";
import { api } from "../client";

/** Begin a check-in conversation with the Best Self twin. */
export function useStartCheckin() {
  return useMutation({
    mutationFn: () => api.post("/checkin/start"),
  });
}

export function useSendCheckinMessage() {
  return useMutation({
    mutationFn: ({ sessionId, text }) =>
      api.post(`/checkin/${sessionId}/message`, { text }),
  });
}
