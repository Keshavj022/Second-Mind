"use client";

import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { useTwins } from "@/api/hooks/useTwins";
import { useLastQueries } from "@/api/hooks/useInsights";
import { useRunSynthesis } from "@/api/hooks/useSynthesis";
import { OrbFieldDynamic } from "@/components/inner/OrbFieldDynamic";
import { Button } from "@/components/ui/Button";
import { AppOrbMark } from "./_home/AppOrbMark";
import { SignalPills } from "./_home/SignalPills";
import { TwinCardStrip } from "./_home/TwinCardStrip";
import { CaptureCTA } from "./_home/CaptureCTA";

/** Day-of / mono date line, e.g. "Tue · May 14 · 09:41". */
function todayLine() {
  const now = new Date();
  const dow = now.toLocaleDateString(undefined, { weekday: "short" });
  const md = now.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const time = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${dow} · ${md} · ${time}`;
}

export default function HomePage() {
  const router = useRouter();
  const { data: twins } = useTwins();
  // lastQueries is fetched so the transparency surface stays warm + available
  // for derived signals; SignalPills reads twins primarily.
  useLastQueries();
  const runSynthesis = useRunSynthesis();

  const hasAnyTwin = Boolean(twins && (twins.best || twins.present || twins.shadow));

  return (
    <div className="flex w-full flex-col pb-24">
      {/* HERO — full-screen orb canvas (identical framing to the /twins page), with the
          title overlaid at the top. The orbs fill the whole first screen, edge to edge. */}
      <section className="relative h-[calc(100vh-3.5rem)] min-h-[34rem] w-full overflow-hidden">
        {/* The orbs — full viewport, same size/vividness as /twins. */}
        <div className="absolute inset-0">
          <OrbFieldDynamic twins={twins} onSelect={(t) => router.push(`/twin/${t}`)} />
        </div>

        {/* Title overlaid at the top (pointer-events let clicks fall through to the orbs). */}
        <div className="absolute inset-x-0 top-0 z-10 mx-auto w-full max-w-[1700px] px-5 pt-4 md:px-10 lg:px-16">
          <AppOrbMark />
          <header className="pointer-events-none pt-5 text-center md:pt-7">
            <div className="mb-3 font-mono text-[11px] uppercase tracking-[0.34em] text-ink-ghost">
              Today
            </div>
            <h1 className="m-0 font-display text-[clamp(2.5rem,5vw,4.25rem)] font-light leading-[1.02] tracking-[-0.03em] text-ink">
              How are <span className="font-light text-ink-soft">the three of you?</span>
            </h1>
            <div className="mt-4 font-mono text-[12px] tracking-[0.06em] text-ink-soft tabular">
              {todayLine()}
            </div>
          </header>
        </div>
      </section>

      {/* Below the fold — centered, constrained content. */}
      <div className="mx-auto w-full max-w-[1700px] px-5 md:px-10 lg:px-16">
        {/* Signal buttons (Sleep / Screen / Steps). */}
        <div className="mx-auto mt-14 w-full max-w-3xl">
          <SignalPills twins={twins} />
        </div>

        {/* "See your today" + the three analytics cards. */}
        {hasAnyTwin ? (
          <div className="mt-12">
            <TwinCardStrip twins={twins} heading="See your today" />
          </div>
        ) : (
          <div className="mt-12 flex flex-col items-center gap-5 text-center">
            <p className="max-w-2xl font-display text-display-lg font-light leading-relaxed text-ink-soft">
              Your three twins are waiting. Run a synthesis to let them read the last day of your
              life and speak.
            </p>
            <Button
              variant="glow"
              size="lg"
              accent="var(--best)"
              disabled={runSynthesis.isPending}
              onClick={() => runSynthesis.mutate({ daysBack: 1 })}
            >
              <Play size={15} />
              {runSynthesis.isPending ? "Synthesizing…" : "Synthesize now"}
            </Button>
            {runSynthesis.isError && (
              <p className="max-w-md text-caption text-[var(--danger)]">
                {runSynthesis.error?.message}
              </p>
            )}
          </div>
        )}

        {/* Capture a thought — last. */}
        <div className="mx-auto mt-14 w-full max-w-2xl">
          <CaptureCTA />
        </div>
      </div>
    </div>
  );
}
