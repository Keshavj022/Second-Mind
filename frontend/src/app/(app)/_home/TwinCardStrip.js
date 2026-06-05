"use client";

import { useRouter } from "next/navigation";
import { useTwinTrajectory } from "@/api/hooks/useTwins";
import { TWIN_META, TWIN_NAMES, momentumPhrase } from "@/lib/twins";
import { CssOrb } from "./CssOrb";
import { Sparkline } from "./Sparkline";

const CARD_GLOW = {
  best: "rgba(245,197,99,0.22)",
  present: "rgba(127,185,212,0.22)",
  shadow: "rgba(196,85,77,0.20)",
};

const TAG = { best: "· best self", present: "· present self", shadow: "· shadow self" };

function firstSentences(text, n = 2) {
  if (!text) return null;
  const parts = text.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) ?? [text];
  return parts.slice(0, n).join(" ").trim();
}

function TwinCard({ twin, state }) {
  const router = useRouter();
  const meta = TWIN_META[twin];
  // Trajectory drives the sparkline; flat line if no history yet.
  const { data: trajectory } = useTwinTrajectory(twin, 7, true);
  const points = trajectory?.snapshots?.map((s) => s.weight) ?? [];

  const msg = firstSentences(state?.todays_message, 2);

  function open() {
    router.push(`/twin/${twin}`);
  }

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      }}
      aria-label={`${meta.label} — open details`}
      className="glass group relative flex h-[340px] w-[248px] shrink-0 snap-center flex-col overflow-hidden px-5 py-5 text-left outline-none transition-[transform,box-shadow] duration-[240ms] [transition-timing-function:var(--ease-twin)] focus-visible:ring-2 focus-visible:ring-ink-soft md:h-[360px] md:w-auto md:flex-1 md:snap-none hover:-translate-y-0.5"
      style={{
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,0.06), 0 30px 60px -30px rgba(0,0,0,0.7), 0 0 60px -10px " +
          CARD_GLOW[twin],
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70 transition-opacity duration-[240ms] group-hover:opacity-100"
        style={{
          background: `radial-gradient(160px 120px at 50% 0%, ${CARD_GLOW[twin]}, transparent 60%)`,
        }}
      />

      <div className="relative z-10 font-mono text-[9px] uppercase tracking-[0.22em] text-ink-ghost">
        {TAG[twin]}
      </div>

      <div className="relative z-10 my-2 flex h-[110px] items-center justify-center">
        <CssOrb twin={twin} size={88} />
      </div>

      <h3 className="relative z-10 m-0 font-display text-[22px] font-medium leading-none tracking-[-0.015em] text-ink">
        {meta.label}
      </h3>

      <p className="relative z-10 mt-2.5 line-clamp-3 font-body text-[13px] font-light leading-[1.5] text-ink-soft">
        {msg ?? (
          <span className="text-ink-faint">
            Hasn&apos;t spoken yet — run a synthesis to let it read your day.
          </span>
        )}
      </p>

      <div className="relative z-10 mt-auto flex items-end justify-between">
        <Sparkline twin={twin} points={points} />
        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-ink-ghost">
          {points.length >= 2 ? "7d" : "—"}
        </span>
      </div>

      {state && (
        <span className="sr-only">
          weight {state.weight?.toFixed(2)}, momentum {momentumPhrase(state.momentum)}
        </span>
      )}
    </article>
  );
}

/**
 * The three per-twin glass cards. Mobile: a horizontal scroll-snapping strip
 * (matches the mockup's swipe row). Desktop (md+): a static 3-up grid.
 */
export function TwinCardStrip({ twins, heading = "Three of you, today" }) {
  return (
    <section>
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 className="m-0 font-display text-[16px] font-normal tracking-[-0.005em] text-ink">
          {heading}
        </h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-ghost md:hidden">
          ↔ swipe
        </span>
      </div>

      <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-4 pt-1.5 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {TWIN_NAMES.map((twin) => (
          <TwinCard key={twin} twin={twin} state={twins?.[twin]} />
        ))}
      </div>
    </section>
  );
}
