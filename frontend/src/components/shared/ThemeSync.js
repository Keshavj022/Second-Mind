"use client";

import { useEffect } from "react";
import { useUiStore } from "@/store/uiStore";

/**
 * Applies the persisted UI theme to <html data-theme>. Until now the store held a `theme`
 * value that nothing read — the root layout hard-coded dark. This bridges the store to the
 * DOM so the light/dark toggle is actually live. Runs client-side only (no SSR mismatch).
 */
export function ThemeSync() {
  const theme = useUiStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
  }, [theme]);
  return null;
}
