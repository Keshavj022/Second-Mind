"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { TWIN_META, TWIN_NAMES } from "@/lib/twins";

/** A single layered, breathing CSS orb — specular highlight + core + bloom halo. */
function MiniOrb({ twin, size, x, y, delay, rhythm }) {
  const m = TWIN_META[twin];
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute rounded-full"
      style={{
        width: size,
        height: size,
        left: `${x}%`,
        top: `${y}%`,
        marginLeft: -size / 2,
        marginTop: -size / 2,
        background: `radial-gradient(circle at 36% 30%, rgba(255,255,255,0.95), transparent 22%),
          radial-gradient(circle at 50% 52%, ${m.orb.glow}, ${m.orb.mid} 46%, ${m.orb.outer} 76%, transparent 94%)`,
        boxShadow: `0 0 ${size * 0.7}px ${m.base}, 0 0 ${size * 1.4}px color-mix(in srgb, ${m.base} 40%, transparent), inset -${size * 0.08}px -${size * 0.1}px ${size * 0.26}px rgba(0,0,0,0.5)`,
        animation: `orb-pulse ${rhythm} ease-in-out infinite`,
        animationDelay: delay,
        willChange: "transform",
      }}
    />
  );
}

const LOGIN_LINES = [
  "Three trajectories, waiting where you left them.",
  "Your Best, Present, and Shadow selves remember.",
  "The gap between who you say you are and how you live.",
];
const SIGNUP_LINES = [
  "We build three living models of you.",
  "Best Self. Present Self. Shadow Self.",
  "From what you write — and what you actually do.",
];

/**
 * The left hero panel of the auth split-screen: a slow constellation of the three twin
 * orbs, the wordmark, the product thesis, a rotating sub-line, and the three twin chips.
 * `variant` swaps the copy between sign-in and sign-up.
 */
export function AuthScene({ variant = "login" }) {
  const lines = variant === "signup" ? SIGNUP_LINES : LOGIN_LINES;
  const [line, setLine] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setLine((i) => (i + 1) % lines.length), 4200);
    return () => clearInterval(t);
  }, [lines.length]);

  return (
    <div className="relative hidden h-full overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
      {/* Orb constellation — kept to the upper/right of the panel so it never sits behind
          the left-aligned headline. */}
      <div className="pointer-events-none absolute inset-0">
        <MiniOrb twin="best" size={132} x={58} y={15} delay="0s" rhythm="5s" />
        <MiniOrb twin="present" size={196} x={80} y={40} delay="-2s" rhythm="4.2s" />
        <MiniOrb twin="shadow" size={116} x={88} y={74} delay="-3.4s" rhythm="6.4s" />
        {/* connective gossamer lines */}
        <svg className="absolute inset-0 h-full w-full opacity-30" aria-hidden>
          <line x1="58%" y1="15%" x2="80%" y2="40%" stroke="url(#g1)" strokeWidth="1" />
          <line x1="80%" y1="40%" x2="88%" y2="74%" stroke="url(#g1)" strokeWidth="1" />
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--best)" stopOpacity="0.5" />
              <stop offset="50%" stopColor="var(--present)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="var(--shadow)" stopOpacity="0.5" />
            </linearGradient>
          </defs>
        </svg>
        {/* Legibility scrim — darkens the left column so copy always reads over the orbs. */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(100deg, color-mix(in srgb, var(--void) 82%, transparent) 0%, color-mix(in srgb, var(--void) 40%, transparent) 42%, transparent 66%)",
          }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 flex items-center gap-2.5"
      >
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ background: "var(--best)", boxShadow: "0 0 12px var(--best)" }}
        />
        <span className="font-display text-body-lg tracking-tight text-ink">Second Mind</span>
      </motion.div>

      <div className="relative z-10 max-w-md">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-[2.5rem] font-light leading-[1.08] tracking-[-0.02em] text-ink"
        >
          Most apps watch what you do.{" "}
          <span className="text-ink-faint">This one watches who you&apos;re becoming.</span>
        </motion.h2>

        <div className="mt-6 h-6 overflow-hidden">
          <motion.p
            key={line}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="font-body text-body-lg text-ink-soft"
          >
            {lines[line]}
          </motion.p>
        </div>

        <div className="mt-9 flex flex-wrap gap-2">
          {TWIN_NAMES.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] tracking-[0.04em]"
              style={{
                borderColor: `color-mix(in srgb, ${TWIN_META[t].base} 36%, transparent)`,
                color: TWIN_META[t].base,
                background: `color-mix(in srgb, ${TWIN_META[t].base} 7%, transparent)`,
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: TWIN_META[t].base, boxShadow: `0 0 8px ${TWIN_META[t].base}` }}
              />
              {TWIN_META[t].label}
            </span>
          ))}
        </div>
      </div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.5 }}
        className="relative z-10 font-mono text-[11px] uppercase tracking-[0.18em] text-ink-ghost"
      >
        Local-first · your data stays on this machine
      </motion.p>
    </div>
  );
}
