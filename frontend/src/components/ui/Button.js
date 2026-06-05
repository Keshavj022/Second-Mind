"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-ink text-void hover:bg-ink-soft disabled:bg-ink-ghost disabled:text-void/60",
  ghost: "bg-transparent text-ink-soft hover:bg-veil hover:text-ink",
  outline: "border border-mist text-ink hover:border-haze hover:bg-veil",
  danger:
    "bg-transparent border border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--danger)]/10",
  // Gradient CTA used in onboarding / hero moments (matches the design files).
  glow: "text-void font-medium",
};

const SIZES = {
  sm: "h-8 px-3 text-caption",
  md: "h-10 px-4 text-body",
  lg: "h-14 px-8 text-body-lg rounded-xl",
  xl: "h-16 px-10 text-display rounded-2xl",
};

export const Button = forwardRef(function Button(
  { variant = "primary", size = "md", accent, className, style, ...props },
  ref,
) {
  // `accent` (a css color, e.g. "var(--best)") tints the glow CTA to match the screen's orb.
  const glowStyle =
    variant === "glow"
      ? accent
        ? {
            background: `linear-gradient(135deg, ${accent} 0%, color-mix(in srgb, ${accent} 55%, #ffffff) 130%)`,
            boxShadow: `0 0 30px -6px ${accent}`,
            ...style,
          }
        : {
            background:
              "linear-gradient(135deg, var(--present) 0%, var(--best) 60%, var(--shadow) 130%)",
            boxShadow: "0 0 28px -6px var(--present)",
            ...style,
          }
      : style;
  return (
    <button
      ref={ref}
      style={glowStyle}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-body font-medium",
        "transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-70",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
});
