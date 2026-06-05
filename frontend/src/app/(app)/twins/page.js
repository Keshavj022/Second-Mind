"use client";

import { useRouter } from "next/navigation";
import { useTwins } from "@/api/hooks/useTwins";
import { OrbFieldDynamic } from "@/components/inner/OrbFieldDynamic";
import { TWIN_NAMES, TWIN_META } from "@/lib/twins";

/**
 * Twins Constellation — the immersive, cinematic full-screen view of the trinity.
 *
 * Faithful to `Design elements/Second Mind - Twins.html`: a full-viewport R3F
 * scene (the gold-standard layered Avatar via OrbFieldDynamic), a top header
 * overlay ("Second Mind" brand dot + "three souls · one mind" mono meta), a
 * subtle vignette, and a bottom row of three centered labels — each a mono tag
 * with a colored swatch dot, the twin's display name, and its poetic trait.
 *
 * Only the orbs are interactive; every overlay is pointer-events-none so clicks
 * fall through to the canvas. Selecting an orb routes to its detail view.
 *
 * Performance rule honored: exactly ONE R3F <canvas> on this page (OrbFieldDynamic).
 */
export default function TwinsConstellationPage() {
  const router = useRouter();
  const { data: twins } = useTwins();

  return (
    // Fill the area under the 56px nav. The page itself owns the dark cinematic
    // field; the global Atmosphere + body --void background sit behind it.
    <div className="relative h-[calc(100vh-56px)] w-full overflow-hidden">
      {/* The trinity. The canvas needs an explicit-height parent (inset-0 here). */}
      <div className="absolute inset-0">
        <OrbFieldDynamic twins={twins} onSelect={(t) => router.push(`/twin/${t}`)} />
      </div>

      {/* Subtle cinematic vignette over the canvas (ported from the mockup). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[3]"
        style={{
          background:
            "radial-gradient(120% 80% at 50% 40%, transparent 50%, color-mix(in srgb, var(--void) 55%, transparent) 100%)," +
            "linear-gradient(180deg, color-mix(in srgb, var(--void) 45%, transparent) 0%, transparent 18%, transparent 78%, color-mix(in srgb, var(--void) 60%, transparent) 100%)",
        }}
      />

      {/* Header overlay — brand dot + mono meta. */}
      <div className="pointer-events-none absolute inset-x-0 top-7 z-[5] flex items-center justify-between px-6 md:px-12">
        <div className="flex items-center gap-3 font-display text-body-lg text-ink">
          <span
            aria-hidden
            className="h-2 w-2 rounded-full"
            style={{
              background: "radial-gradient(circle at 35% 30%, #fff, var(--present) 70%)",
              boxShadow: "0 0 12px color-mix(in srgb, var(--present) 70%, transparent)",
            }}
          />
          Second Mind
        </div>
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-faint">
          three souls · one mind
        </div>
      </div>

      {/* Bottom row of three centered labels — one per twin. Each label is a real
          button so keyboard/SR users get a reachable, labeled route to the detail
          view (the 3D orbs are pointer-only). */}
      <div className="absolute inset-x-0 bottom-8 z-[5] grid grid-cols-3 md:bottom-16">
        {TWIN_NAMES.map((name) => {
          const meta = TWIN_META[name];
          return (
            <button
              key={name}
              type="button"
              onClick={() => router.push(`/twin/${name}`)}
              aria-label={`Open ${meta.label}`}
              className="px-3 text-center md:px-6"
            >
              <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-faint">
                <span
                  aria-hidden
                  className="mr-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full align-middle"
                  style={{
                    background: meta.orb.mid,
                    boxShadow: `0 0 8px ${meta.orb.glow}`,
                  }}
                />
                {name}
              </div>
              <div className="font-display text-xl leading-none tracking-[-0.02em] text-ink md:text-[28px]">
                {meta.label}
              </div>
              <div className="mt-2.5 font-body text-[12px] font-light tracking-[0.02em] text-ink-soft md:mt-2.5 md:text-[13px]">
                {meta.trait}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
