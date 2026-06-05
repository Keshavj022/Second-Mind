"use client";

import { motion } from "framer-motion";
import { TWIN_META, TWIN_NAMES, isTwinName } from "@/lib/twins";

/** Tone labels per the brief — interpretive frame, not data. */
const TONE = {
  best: "warm · specific",
  present: "mirror · observational",
  shadow: "honest · clinical",
};

/** Mini CSS orb (no canvas — one R3F canvas/page rule). Colors come from TWIN_META.orb. */
function MiniOrb({ name }) {
  const { orb, rhythm } = TWIN_META[name];
  return (
    <span
      aria-hidden
      className="relative block h-11 w-11 shrink-0 self-start rounded-full"
      style={{
        background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,0.9), transparent 38%), radial-gradient(circle at 70% 75%, ${orb.outer}, transparent 60%), radial-gradient(circle at 50% 55%, ${orb.core}, ${orb.outer} 60%, #060611 95%)`,
        boxShadow: `inset 0 0 8px rgba(255,255,255,0.18), inset 0 -4px 12px rgba(0,0,0,0.4), 0 0 10px ${orb.glow}, 0 0 26px ${orb.glow}`,
        animation: `orb-pulse ${rhythm} ease-in-out infinite`,
      }}
    />
  );
}

/** One glass response card with a colored left rail + mini-orb + name + tone + message. */
function VoiceCard({ name, message, index, reduceMotion }) {
  const meta = TWIN_META[name];
  const base = meta.base;
  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        delay: reduceMotion ? 0 : 0.2 + index * 0.35,
        duration: 0.7,
        ease: [0.2, 0.7, 0.2, 1],
      }}
      className="glass relative grid grid-cols-[44px_1fr] gap-3.5 overflow-hidden p-4 pb-[18px]"
      style={{ boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 0 40px -8px ${meta.glow}` }}
    >
      {/* colored left rail */}
      <span
        aria-hidden
        className="absolute inset-y-[14px] left-0 w-[2px] rounded opacity-60"
        style={{
          background: `linear-gradient(180deg, transparent, ${base}, transparent)`,
          boxShadow: `0 0 8px ${base}`,
        }}
      />
      <MiniOrb name={name} />
      <div className="min-w-0">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="font-display text-[13px] font-medium text-ink">{meta.label}</span>
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
            {TONE[name]}
          </span>
        </div>
        <p className="m-0 font-body text-[13.5px] font-light leading-[1.48] text-ink-soft">
          {message}
        </p>
      </div>
    </motion.article>
  );
}

/**
 * "Three voices": the user-quote card followed by the three sequenced twin response cards.
 * Responses arrive from the capture result's `twin_responses` (name + message). We render
 * in the canonical best→present→shadow order regardless of array order from the backend.
 */
export function TwinVoices({ thought, responses, reduceMotion }) {
  const byName = new Map(
    (responses ?? []).filter((r) => isTwinName(r.name)).map((r) => [r.name, r]),
  );
  const ordered = TWIN_NAMES.map((n) => byName.get(n)).filter(Boolean);

  return (
    <div className="flex flex-col gap-3.5">
      {/* user quote */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}
        className="rounded-2xl border border-dashed border-mist bg-surface-2 px-[18px] py-4"
      >
        <div className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-ink-ghost">
          your thought
        </div>
        <p className="m-0 font-display text-[13px] font-light leading-[1.5] text-ink-soft">
          {thought}
        </p>
      </motion.div>

      {ordered.map((r, i) => (
        <VoiceCard
          key={r.name}
          name={r.name}
          message={r.message}
          index={i}
          reduceMotion={reduceMotion}
        />
      ))}
    </div>
  );
}
