import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Persistent UI state. FRONTEND.md's "Inner" (contemplative) and "Operator" (technical)
 * modes are keyed internally as twin <-> analyst.
 */
export const useUiStore = create(
  persist(
    (set) => ({
      mode: "twin", // "twin" (inner) | "analyst" (operator)
      setMode: (mode) => set({ mode }),
      toggleMode: () => set((s) => ({ mode: s.mode === "twin" ? "analyst" : "twin" })),
      theme: "dark",
      setTheme: (theme) => set({ theme }),
      reducedMotionOverride: false,
      setReducedMotionOverride: (reducedMotionOverride) => set({ reducedMotionOverride }),
    }),
    {
      name: "second-mind-ui",
      partialize: (s) => ({
        mode: s.mode,
        theme: s.theme,
        reducedMotionOverride: s.reducedMotionOverride,
      }),
    },
  ),
);
