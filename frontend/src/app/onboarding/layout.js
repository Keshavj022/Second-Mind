"use client";

import { usePathname } from "next/navigation";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { LoadingState } from "@/components/shared/LoadingState";

const STEPS = [
  { slug: "welcome", label: "Welcome", accent: "var(--present)" },
  { slug: "about", label: "About you", accent: "var(--present)" },
  { slug: "personality", label: "Personality", accent: "var(--best)" },
  { slug: "values", label: "Values", accent: "var(--best)" },
  { slug: "identity", label: "Identity", accent: "var(--shadow)" },
  { slug: "connect", label: "Connect", accent: "var(--present)" },
  { slug: "reveal", label: "Your twins", accent: "var(--best)" },
];

/** Shared onboarding chrome: title, breathing halo, and a visible step indicator. */
export default function OnboardingLayout({ children }) {
  const pathname = usePathname();
  const { ready, authed } = useAuthGuard();
  const found = STEPS.findIndex((s) => pathname.endsWith(s.slug));
  const stepIndex = found === -1 ? 0 : found;
  const current = STEPS[stepIndex];

  // Onboarding is for signed-in visitors only; useAuthGuard sends the rest to /login.
  if (!ready || !authed) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState mode="inner" label={ready ? "Taking you to sign in" : "Waking up"} />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Ambient halo, tinted to the current step's accent */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-1/3 -z-10 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl transition-all duration-1000"
        style={{
          background: `radial-gradient(circle, ${current.accent}, transparent 70%)`,
          animation: "breathe 8s ease-in-out infinite",
        }}
      />

      {/* Header: eyebrow + thin rounded progress segments near the top */}
      <header className="flex flex-col items-center gap-4 pt-6">
        <span className="font-mono text-caption uppercase tracking-[0.4em] text-ink-soft">
          Second&nbsp;Mind
        </span>

        {/* Mockup's thin rounded progress SEGMENTS — active = bright + soft glow. */}
        <div className="flex items-center justify-center gap-1.5">
          {STEPS.map((s, i) => {
            const done = i < stepIndex;
            const active = i === stepIndex;
            return (
              <span
                key={s.slug}
                className="h-[3px] rounded-full transition-all duration-500"
                style={{
                  width: active ? 26 : 22,
                  background: active
                    ? "rgba(255,255,255,0.9)"
                    : done
                      ? `color-mix(in srgb, ${s.accent} 55%, rgba(255,255,255,0.14))`
                      : "rgba(255,255,255,0.08)",
                  boxShadow: active ? `0 0 8px ${s.accent}, 0 0 14px ${s.accent}` : "none",
                }}
              />
            );
          })}
        </div>

        <span
          className="font-mono text-caption uppercase tracking-[0.2em]"
          style={{ color: current.accent }}
        >
          Step {stepIndex + 1} of {STEPS.length} · {current.label}
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 pb-16 pt-4">
        <div className="w-full max-w-2xl">{children}</div>
      </main>
    </div>
  );
}
