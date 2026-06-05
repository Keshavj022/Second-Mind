export const TWIN_NAMES = ["best", "present", "shadow"];

/**
 * Twin registry. `base/glow/deep/inflect` are CSS var() refs for DOM styling;
 * `orb` is the literal-hex palette + animation personality for the R3F Avatar
 * (ported from `Design elements/Second Mind - Twins.html`). `rhythm`/`trait` are
 * the poetic chrome shown on the twin + check-in screens.
 */
export const TWIN_META = {
  best: {
    label: "Best Self",
    tagline: "if you follow through on what you value",
    trait: "patient · breathing · luminous",
    rhythm: "5.0s",
    base: "var(--best)",
    glow: "var(--best-glow)",
    deep: "var(--best-deep)",
    inflect: "var(--best-inflect)",
    orb: {
      core: "#fff4d6",
      mid: "#f5c563",
      outer: "#b8e0a3",
      glow: "#d8c878",
      breathSpeed: 0.55,
      breathAmp: 0.06,
      rotSpeed: 0.16,
      wobble: 0,
      fragment: false,
      particleCount: 70,
      particleScale: 2.2,
      particleColor: "#f5c563",
      coreIntensity: 1.6,
      haloOpacity: 0.16,
    },
  },
  present: {
    label: "Present Self",
    tagline: "if you continue exactly as you are",
    trait: "here · uncertain · listening",
    rhythm: "4.2s",
    base: "var(--present)",
    glow: "var(--present-glow)",
    deep: "var(--present-deep)",
    inflect: "var(--present-inflect)",
    orb: {
      core: "#eaf6fc",
      mid: "#7fb9d4",
      outer: "#a8d4e8",
      glow: "#7fb9d4",
      breathSpeed: 0.95,
      breathAmp: 0.045,
      rotSpeed: 0.22,
      wobble: 0.055,
      fragment: false,
      particleCount: 30,
      particleScale: 1.8,
      particleColor: "#a8d4e8",
      coreIntensity: 1.3,
      haloOpacity: 0.14,
    },
  },
  shadow: {
    label: "Shadow Self",
    tagline: "if you drift from what you value",
    trait: "unseen · withered · waiting",
    rhythm: "6.4s",
    base: "var(--shadow)",
    glow: "var(--shadow-glow)",
    deep: "var(--shadow-deep)",
    inflect: "var(--shadow-inflect)",
    orb: {
      core: "#8a3a36",
      mid: "#c4554d",
      outer: "#7a2f2b",
      glow: "#c4554d",
      breathSpeed: 1.45,
      breathAmp: 0.085,
      rotSpeed: 0.11,
      wobble: 0,
      fragment: true, // the Shadow's body is a noise-displaced, arrhythmic shell
      particleCount: 32,
      particleScale: 1.5,
      particleColor: "#c4554d",
      coreIntensity: 0.85,
      haloOpacity: 0.12,
    },
  },
};

/** Deterministic breath phase per twin so the three are never synced. */
export const TWIN_PHASE = { best: 0, present: 2.1, shadow: 4.3 };

export function isTwinName(value) {
  return value === "best" || value === "present" || value === "shadow";
}

/** Human phrase for a twin's momentum, for aria-labels + captions. */
export function momentumPhrase(momentum) {
  if (momentum > 0.05) return "rising";
  if (momentum < -0.05) return "falling";
  return "steady";
}
