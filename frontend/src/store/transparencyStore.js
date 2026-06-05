import { create } from "zustand";

/**
 * Global transparency state — the SQL behind whatever is on screen.
 * Any data-producing view calls `show({ title, sql, sources, rowCount, ... })`;
 * the global drawer (opened via `?`, the chrome icon, or `show()`) reads `payload`
 * and keeps the last ~20 events for the inspector feed.
 *
 * Payload shape: { title, explanation, sql, sources[], rowCount, durationMs, twin, rows[], citations[] }
 */
export const useTransparencyStore = create((set) => ({
  open: false,
  payload: null,
  events: [],

  show: (payload) =>
    set((s) => ({
      payload,
      open: true,
      events: payload?.sql ? [payload, ...s.events].slice(0, 20) : s.events,
    })),
  // Record without forcing the drawer open (keeps the latest as the default payload).
  record: (payload) =>
    set((s) => ({
      payload: s.payload ?? payload,
      events: payload?.sql ? [payload, ...s.events].slice(0, 20) : s.events,
    })),
  close: () => set({ open: false }),
  toggle: () => set((s) => ({ open: !s.open })),
}));
