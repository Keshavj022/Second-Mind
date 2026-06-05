"use client";

import { useWebGL } from "@/hooks/useWebGL";
import { TwinOrbDynamic } from "./TwinOrbDynamic";
import { TWIN_META } from "@/lib/twins";

/**
 * The glowing orb hero shown at the top of onboarding screens (matches the design files).
 * Real React Three Fiber orb (bloom + fresnel halo) when WebGL is available; a layered,
 * specular CSS orb otherwise — both read as a 3D celestial body, not a flat gradient.
 *
 * The canvas is constrained to a centered square and feathered with a radial mask so the orb
 * floats on the page with no visible rectangular edge.
 */
export function OnboardingOrb({ twin = "best", height = 320, weight = 0.62, momentum = 0.22 }) {
  const webgl = useWebGL();
  const meta = TWIN_META[twin];

  const mask =
    "radial-gradient(closest-side circle at 50% 50%, #000 62%, rgba(0,0,0,0.45) 78%, transparent 92%)";
  const ringMask =
    "radial-gradient(circle, transparent 60%, #000 61%, #000 66%, transparent 68%)";
  const ring = height * 1.3;

  return (
    <div
      className="pointer-events-none relative flex w-full justify-center"
      style={{ height, animation: "orb-in 1s var(--ease-expo) both" }}
      aria-hidden
    >
      {/* Slow-rotating accent ring behind the orb — adds depth + motion. */}
      <div
        className="absolute left-1/2 top-1/2"
        style={{
          width: ring,
          height: ring,
          marginLeft: -ring / 2,
          marginTop: -ring / 2,
          borderRadius: "50%",
          background: `conic-gradient(from 0deg, transparent 0deg, ${meta.base} 60deg, transparent 150deg, transparent 250deg, color-mix(in srgb, ${meta.base} 55%, transparent) 300deg, transparent 360deg)`,
          WebkitMask: ringMask,
          mask: ringMask,
          opacity: 0.55,
          animation: "spin-slow 26s linear infinite",
        }}
      />
      <div
        className="relative"
        style={{ height, width: height, WebkitMaskImage: mask, maskImage: mask }}
      >
        {webgl ? (
          <TwinOrbDynamic twin={twin} weight={weight} momentum={momentum} />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <span
              className="block rounded-full"
              style={{
                width: height * 0.62,
                height: height * 0.62,
                background: `
                  radial-gradient(circle at 38% 30%, rgba(255,255,255,0.92), transparent 20%),
                  radial-gradient(circle at 35% 32%, ${meta.glow}, ${meta.base} 46%, ${meta.deep} 78%, transparent 94%)`,
                boxShadow: `0 0 90px ${meta.base}, 0 0 180px color-mix(in srgb, ${meta.base} 45%, transparent), inset -18px -24px 60px rgba(0,0,0,0.55)`,
                animation: "breathe 7s ease-in-out infinite",
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
