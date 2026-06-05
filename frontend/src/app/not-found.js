import Link from "next/link";
import { Atmosphere } from "@/components/inner/Atmosphere";

/**
 * Themed 404. Renders inside the root layout (outside AppShell), so it's self-contained:
 * the cosmic atmosphere, a faint drifting orb, and a route home. Keeps the deep-space
 * identity instead of Next's unstyled default.
 */
export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Atmosphere />

      <span
        aria-hidden
        className="pointer-events-none mb-10 h-28 w-28 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 36% 30%, rgba(255,255,255,0.85), transparent 24%), radial-gradient(circle at 50% 55%, var(--shadow-glow), var(--shadow) 48%, var(--shadow-deep) 80%, transparent 94%)",
          boxShadow: "0 0 70px var(--shadow), 0 0 140px color-mix(in srgb, var(--shadow) 40%, transparent)",
          animation: "orb-pulse 6.4s ease-in-out infinite",
        }}
      />

      <p className="font-mono text-caption uppercase tracking-[0.4em] text-ink-faint">404</p>
      <h1 className="mt-3 font-display text-display-lg font-light tracking-[-0.02em] text-ink">
        This path drifted off.
      </h1>
      <p className="mt-3 max-w-md text-body-lg text-ink-soft">
        Nothing lives at this address. Your three selves are still where you left them.
      </p>

      <Link
        href="/"
        className="mt-8 inline-flex items-center gap-2 rounded-xl px-6 py-3 font-medium text-void transition-transform hover:scale-[1.03]"
        style={{
          background: "linear-gradient(135deg, var(--present) 0%, var(--best) 70%, var(--shadow) 130%)",
          boxShadow: "0 0 28px -6px var(--present)",
        }}
      >
        Return home →
      </Link>
    </div>
  );
}
