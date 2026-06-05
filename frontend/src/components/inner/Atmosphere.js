/**
 * Layered CSS cosmic atmosphere — drifting aurora pools + a vignette — behind Inner-mode
 * pages without their own R3F canvas. Pure CSS, GPU-cheap; halts under reduced motion.
 */
export function Atmosphere() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div
        className="absolute -left-1/4 top-[-20%] h-[55rem] w-[55rem] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--shadow) 26%, transparent), transparent 65%)",
          animation: "drift 22s ease-in-out infinite",
        }}
      />
      <div
        className="absolute right-[-15%] top-[10%] h-[42rem] w-[42rem] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--best) 18%, transparent), transparent 60%)",
          animation: "drift 28s ease-in-out infinite reverse",
        }}
      />
      <div
        className="absolute bottom-[-25%] left-1/3 h-[48rem] w-[48rem] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--present) 14%, transparent), transparent 60%)",
          animation: "drift 32s ease-in-out infinite",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 30%, transparent 55%, color-mix(in srgb, var(--void) 80%, transparent) 100%)",
        }}
      />
    </div>
  );
}
