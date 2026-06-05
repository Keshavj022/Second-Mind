"use client";

import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * A labeled input for the auth screens. Floating-ish label, a focus glow tinted to the
 * screen accent, inline error text, and a reveal toggle for password fields. Kept
 * deliberately close to the app's glass language so the auth flow feels native.
 */
export const Field = forwardRef(function Field(
  { id, label, type = "text", accent = "var(--present)", error, hint, icon: Icon, className, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword && reveal ? "text" : type;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={id}
        className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-faint transition-colors"
        style={focused ? { color: accent } : undefined}
      >
        {label}
      </label>

      <div
        className="relative flex items-center rounded-xl border transition-all duration-200"
        style={{
          background: "var(--surface-4)",
          borderColor: error ? "var(--danger)" : focused ? `color-mix(in srgb, ${accent} 60%, transparent)` : "var(--mist)",
          boxShadow: focused && !error ? `0 0 0 3px color-mix(in srgb, ${accent} 14%, transparent), 0 0 26px -12px ${accent}` : "none",
        }}
      >
        {Icon && (
          <span className="pl-3.5 text-ink-faint" style={focused ? { color: accent } : undefined}>
            <Icon size={16} strokeWidth={1.6} />
          </span>
        )}
        <input
          ref={ref}
          id={id}
          type={inputType}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          className={cn(
            "w-full bg-transparent py-3 text-[15px] text-ink outline-none placeholder:text-ink-ghost",
            Icon ? "pl-2.5" : "pl-3.5",
            isPassword ? "pr-11" : "pr-3.5",
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            aria-label={reveal ? "Hide password" : "Show password"}
            className="absolute right-1 flex h-9 w-9 items-center justify-center rounded-lg text-ink-faint transition-colors hover:text-ink"
          >
            {reveal ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
          </button>
        )}
      </div>

      {error ? (
        <span id={`${id}-msg`} role="alert" className="text-caption text-[var(--danger)]">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-msg`} className="text-caption text-ink-ghost">
          {hint}
        </span>
      ) : null}
    </div>
  );
});
