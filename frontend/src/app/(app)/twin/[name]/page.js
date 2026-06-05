"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Moon, MonitorSmartphone } from "lucide-react";
import { useTwin, useTwinTrajectory } from "@/api/hooks/useTwins";
import { useThoughts } from "@/api/hooks/useThoughts";
import { useLastQueries } from "@/api/hooks/useInsights";
import { TwinOrbDynamic } from "@/components/inner/TwinOrbDynamic";
import { SignalChip } from "@/components/operator/SignalChip";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";
import { SchemaBadge } from "@/components/ui/Pill";
import { useWebGL } from "@/hooks/useWebGL";
import { useTransparency } from "@/hooks/useTransparency";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { TWIN_META, isTwinName, momentumPhrase } from "@/lib/twins";
import { TrajectoryCurve } from "./TrajectoryCurve";

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

/** A poetic, momentum-aware phrase to emphasize in the hero state line. */
function statePhrase(name, momentum) {
  const m = momentum ?? 0;
  const map = {
    best: { up: "genuinely showing up", flat: "holding the line", down: "slipping from your own standard" },
    present: { up: "quietly leaning in", flat: "quietly avoidant", down: "drifting on autopilot" },
    shadow: { up: "growing louder", flat: "watching from the edges", down: "receding, for now" },
  };
  const band = m > 0.05 ? "up" : m < -0.05 ? "down" : "flat";
  return map[name]?.[band] ?? "steady";
}

/** Second clause of the hero state line. */
function stateTail(name, momentum) {
  const m = momentum ?? 0;
  if (name === "best") return m >= -0.05 ? "The effort is showing." : "The gap is widening.";
  if (name === "shadow") return m > 0.05 ? "The pattern is asserting itself." : "It hasn't taken hold yet.";
  return m >= -0.05 ? "The mirror has held steady." : "The mirror tilts away.";
}

/** Dominant-state caption for a given day's snapshot. */
function dominantFor(name, momentum) {
  const m = momentum ?? 0;
  const lead = { best: "Aligned.", present: "Curious.", shadow: "Restless." }[name] ?? "Present.";
  return { lead, emphasis: statePhrase(name, m) };
}

/** Build the 7-point series from trajectory snapshots, padded/labelled. */
function buildPoints(snapshots, todayMomentum) {
  const snaps = (snapshots ?? []).slice(-7);
  if (snaps.length === 0) return [];
  return snaps.map((s, i) => {
    const d = s.synthesized_at ? new Date(s.synthesized_at) : null;
    const isToday = i === snaps.length - 1;
    return {
      label: isToday ? "Today" : d ? WEEKDAY[d.getDay()] : String(i),
      weight: Number(s.weight ?? 0),
      momentum: isToday ? (todayMomentum ?? s.momentum ?? 0) : Number(s.momentum ?? 0),
      date: d,
      isToday,
    };
  });
}

/** 30-day drift projection from current momentum + which twin. */
function forecast(name, momentum, weight) {
  const m = momentum ?? 0;
  if (name === "best") {
    if (m > 0.05) return "…strengthen. The best version of you gets harder to ignore.";
    if (m < -0.05) return "…fade toward the present. Stated values stay louder than your days.";
    return "…hold its ground. Steady, neither gaining nor losing you.";
  }
  if (name === "shadow") {
    if (m > 0.05) return "…take up more room. The avoided thing keeps getting easier to avoid.";
    if (m < -0.05) return "…lose its grip. The drift reverses, quietly.";
    return "…linger at the edges, neither growing nor leaving.";
  }
  // present
  if (m < -0.05) return "…drift further from Best. The mirror stays kind, but its voice gets quieter.";
  if (m > 0.05) return "…inch toward Best. The reflection sharpens.";
  return "…stay the mirror it is. What you do today is what you keep doing.";
}

export default function TwinDetailPage() {
  const params = useParams();
  const router = useRouter();
  const hasWebGL = useWebGL();
  const reduced = useReducedMotion();
  const { show } = useTransparency();
  const name = params?.name;

  const valid = name && isTwinName(name);
  const meta = valid ? TWIN_META[name] : null;

  const { data: twin, isPending, isError, error, refetch } = useTwin(name, valid);
  const { data: trajectory } = useTwinTrajectory(name, 7, valid);
  const { data: lastQueries } = useLastQueries();
  const { data: thoughts } = useThoughts({ limit: 30 });

  const points = useMemo(
    () => buildPoints(trajectory?.snapshots, twin?.momentum),
    [trajectory?.snapshots, twin?.momentum],
  );

  // default selection = Today (last point)
  const [selectedIndex, setSelectedIndex] = useState(null);
  const effIndex = selectedIndex == null ? points.length - 1 : selectedIndex;
  const selected = points[effIndex];

  if (!valid) {
    return (
      <div className="container-portrait py-16 text-center">
        <p className="font-display text-display text-ink-soft">Unknown twin.</p>
        <button onClick={() => router.push("/")} className="mt-4 text-caption text-link">
          back home
        </button>
      </div>
    );
  }

  const accent = meta.orb.mid; // literal hex
  const inflect = meta.orb.outer;
  // Foreground text/icon accent: orb.outer is too dark on near-black for the
  // shadow twin (#7a2f2b fails WCAG); orb.glow is the readable variant. Keep
  // SVG/orb visuals on `inflect`, use `inflectText` for DOM text & icons.
  const inflectText = meta.orb.glow;
  const glow = meta.orb.glow;

  function inspect() {
    const q = lastQueries?.queries?.find((x) => x.twin === name);
    show({
      title: `${meta.label} — evidence`,
      explanation:
        "This twin's state came from one cross-source Coral SQL query joining what you said with what you did.",
      sql: q?.sql,
      sources: q?.sources,
      rowCount: q?.row_count,
      durationMs: q?.duration_ms,
      twin: name,
      citations: twin?.citations,
    });
  }

  // Thought quoted in the selected-day panel: closest thought on (or before) that day.
  const selectedThought = useMemo(() => {
    if (!selected?.date || !Array.isArray(thoughts)) return null;
    const dayEnd = new Date(selected.date);
    dayEnd.setHours(23, 59, 59, 999);
    const onDay = thoughts.find((t) => {
      const td = new Date(t.created_at);
      return td.toDateString() === selected.date.toDateString();
    });
    if (onDay) return onDay;
    // fallback: most recent thought at/before this day
    return thoughts.find((t) => new Date(t.created_at) <= dayEnd) ?? null;
  }, [selected?.date, thoughts]);

  const dateLabel = selected?.date
    ? selected.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })
    : "—";

  const dom = dominantFor(name, selected?.momentum);
  const confidence = Math.min(92, 48 + points.length * 6);

  return (
    <div className="relative">
      {/* ambient accent glow behind the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: `radial-gradient(60% 46% at 50% 14%, color-mix(in srgb, ${glow} 16%, transparent), transparent 70%)`,
        }}
      />

      <div className="container-portrait flex flex-col gap-7 py-6 md:max-w-2xl">
        {/* back + label nav (page-local; ModeAwareNav stays above) */}
        <div className="grid grid-cols-[auto_1fr_auto] items-center">
          <button
            onClick={() => router.push("/")}
            aria-label="Back"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-mist bg-surface-4 text-ink-faint transition-colors hover:text-ink-soft"
          >
            <ArrowLeft size={16} />
          </button>
          <span className="text-center font-mono text-[10px] uppercase tracking-[0.22em] text-ink-faint">
            Trajectory
          </span>
          <span aria-hidden className="h-9 w-9" />
        </div>

        {/* ── Hero: the single allowed canvas ── */}
        <section className="flex flex-col items-center text-center">
          <div className="h-44 w-44">
            {hasWebGL ? (
              <TwinOrbDynamic twin={name} weight={twin?.weight} momentum={twin?.momentum} />
            ) : (
              <div
                className="mx-auto h-32 w-32 rounded-full"
                style={{
                  background: `radial-gradient(circle at 35% 30%, ${meta.orb.core}, ${accent} 55%, ${meta.orb.outer})`,
                  boxShadow: `0 0 60px ${glow}, 0 0 130px color-mix(in srgb, ${glow} 50%, transparent)`,
                  animation: reduced ? undefined : `breathe ${meta.rhythm} ease-in-out infinite`,
                }}
              />
            )}
          </div>

          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-faint">
            · {name} self · {meta.rhythm} rhythm
          </p>
          <h1
            className="mt-3 font-display text-[2rem] font-light leading-none tracking-tight"
            style={{ color: "var(--ink)" }}
          >
            {meta.label}
          </h1>

          <p className="mt-4 max-w-[300px] text-balance font-display text-[17px] font-light leading-relaxed text-ink-soft">
            {isPending ? (
              meta.tagline
            ) : (
              <>
                You&apos;ve been{" "}
                <span className="text-ink" style={{ color: accent }}>
                  {statePhrase(name, twin?.momentum)}
                </span>{" "}
                this week. {stateTail(name, twin?.momentum)}
              </>
            )}
          </p>
        </section>

        {isError ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : isPending ? (
          <LoadingState mode="inner" />
        ) : (
          <>
            {/* ── 7-DAY TRAJECTORY ── */}
            <section>
              <div className="mb-3 flex items-baseline justify-between px-1">
                <h2 className="font-display text-[15px] text-ink">7-day trajectory</h2>
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-faint">
                  tap any day
                </span>
              </div>

              <div
                className="glass px-2 pb-2 pt-3"
                style={{ boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 0 40px -10px ${glow}` }}
              >
                {points.length > 0 ? (
                  <>
                    <TrajectoryCurve
                      accent={accent}
                      inflect={inflect}
                      points={points}
                      selectedIndex={selectedIndex == null ? points.length - 1 : selectedIndex}
                      onSelect={setSelectedIndex}
                      reduced={reduced}
                    />
                    <div
                      className="mt-1 grid px-3 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint"
                      style={{ gridTemplateColumns: `repeat(${points.length}, 1fr)` }}
                    >
                      {points.map((p, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedIndex(i)}
                          className={`text-center transition-colors ${
                            i === effIndex ? "font-medium text-ink" : "hover:text-ink-soft"
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="px-3 py-8 text-center text-caption text-ink-faint">
                    No trajectory yet. Run a synthesis to begin tracing this twin.
                  </p>
                )}
              </div>
            </section>

            {/* ── Selected-day panel ── */}
            {selected && (
              <section
                className="glass relative overflow-hidden p-5"
                style={{
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 30px 50px -30px rgba(0,0,0,0.6), 0 0 50px -10px color-mix(in srgb, ${glow} 35%, transparent)`,
                }}
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(180px 100px at 100% 0%, color-mix(in srgb, ${glow} 30%, transparent), transparent 65%)`,
                    opacity: 0.45,
                  }}
                />
                <div className="relative">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-faint">
                      {selected.isToday ? "today · dominant state" : "that day · dominant state"}
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.08em] text-ink-soft">
                      {dateLabel}
                    </span>
                  </div>

                  <p className="mb-4 text-balance font-display text-[24px] font-light leading-tight text-ink">
                    {dom.lead}{" "}
                    <b className="font-medium" style={{ color: inflectText }}>
                      {dom.emphasis.charAt(0).toUpperCase() + dom.emphasis.slice(1)}.
                    </b>
                  </p>

                  {selectedThought ? (
                    <p
                      className="mb-5 py-2.5 pl-3.5 pr-3 font-display text-[14px] font-light italic leading-relaxed text-ink-soft"
                      style={{
                        borderLeft: `1.5px solid ${accent}`,
                        boxShadow: `-8px 0 16px -8px color-mix(in srgb, ${glow} 40%, transparent)`,
                      }}
                    >
                      &ldquo;{selectedThought.content}&rdquo;
                    </p>
                  ) : (
                    <p className="mb-5 py-2.5 pl-3.5 font-display text-[14px] font-light italic leading-relaxed text-ink-faint"
                      style={{ borderLeft: `1.5px solid color-mix(in srgb, ${accent} 50%, transparent)` }}>
                      No thought recorded this day.
                    </p>
                  )}

                  {/* signal chips: sleep + screen */}
                  <div className="mb-5 flex gap-2">
                    <SignalStat
                      icon={<Moon size={12} />}
                      accent={inflectText}
                      value={selected.isToday ? sleepFromTwin(twin) : "—"}
                      unit=""
                      label="nights"
                    />
                    <SignalStat
                      icon={<MonitorSmartphone size={12} />}
                      accent={inflectText}
                      value={selected.isToday ? screenFromTwin(twin) : "—"}
                      unit=""
                      label="tracks"
                    />
                  </div>

                  {/* twin response */}
                  <div className="border-t border-dashed border-mist pt-4">
                    <div className="mb-2.5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.22em] text-ink-faint">
                      <span
                        aria-hidden
                        className="h-3.5 w-3.5 rounded-full"
                        style={{
                          background: `radial-gradient(circle at 32% 26%, rgba(255,255,255,0.9), transparent 40%), radial-gradient(circle at 50% 55%, ${meta.orb.core}, ${meta.orb.outer} 70%)`,
                          boxShadow: `0 0 8px ${glow}`,
                        }}
                      />
                      {name} self · response
                    </div>
                    <p className="font-light leading-relaxed text-[14px] text-ink-soft">
                      {selected.isToday
                        ? twin?.todays_message ||
                          `${meta.label} hasn't spoken yet. Run a synthesis to let it read the last day of your life.`
                        : `${dom.lead} ${dom.emphasis}. The pattern holds — it isn't failure, it's a rhythm of approach and retreat.`}
                    </p>

                    {selected.isToday && twin?.citations?.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {twin.citations.map((c, i) => (
                          <span
                            key={i}
                            className="flex items-center gap-1.5 rounded-full border border-mist px-2.5 py-1 text-caption text-ink-soft"
                          >
                            {c.source && <SchemaBadge schema={c.source} />}
                            <span>{c.summary}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {selected.isToday &&
                      twin?.signal_counts &&
                      Object.keys(twin.signal_counts).length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {Object.entries(twin.signal_counts).map(([kind, count]) => (
                            <SignalChip key={kind} kind={kind} count={count} />
                          ))}
                        </div>
                      )}

                    <div className="mt-4 flex items-center gap-4 text-caption text-ink-faint">
                      <span className="tabular">weight {(twin?.weight ?? 0).toFixed(2)}</span>
                      <span>·</span>
                      <span>momentum {momentumPhrase(twin?.momentum)}</span>
                      <span>·</span>
                      <button
                        onClick={inspect}
                        className="underline-offset-4 transition-colors hover:text-ink-soft hover:underline"
                      >
                        view evidence
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ── Forecast ── */}
            <section
              className="glass relative overflow-hidden p-5"
              style={{
                background: `linear-gradient(160deg, color-mix(in srgb, ${accent} 6%, transparent), rgba(255,255,255,0.02)), rgba(255,255,255,0.02)`,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.05), 0 0 60px -20px ${glow}`,
              }}
            >
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(240px 160px at 0% 0%, color-mix(in srgb, ${glow} 30%, transparent), transparent 70%)`,
                  opacity: 0.55,
                }}
              />
              <div className="relative">
                <div className="mb-3.5 flex items-center gap-2.5 font-mono text-[9px] uppercase tracking-[0.22em] text-ink-faint">
                  <span
                    aria-hidden
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      background: accent,
                      boxShadow: `0 0 8px ${accent}`,
                      animation: reduced ? undefined : "breathe 2s ease-in-out infinite",
                    }}
                  />
                  forecast · projected drift
                </div>
                <h3 className="font-display text-[18px] font-light leading-snug text-ink-soft">
                  If today continues, <span className="text-ink">in 30 days</span> this twin will…
                </h3>
                <p
                  className="mt-3.5 text-balance font-display text-[20px] leading-snug tracking-tight"
                  style={{ color: inflectText, textShadow: `0 0 18px color-mix(in srgb, ${glow} 50%, transparent)` }}
                >
                  {forecast(name, twin?.momentum, twin?.weight)}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-dashed border-mist pt-3.5 font-mono text-[9px] uppercase tracking-[0.18em] text-ink-faint">
                  <span>
                    confidence · <b className="font-medium text-ink-soft">{confidence}%</b>
                  </span>
                  <span>updated nightly</span>
                </div>
              </div>
            </section>

            {/* ── Compare twins pill ── */}
            <div className="flex justify-center pt-1">
              <button
                onClick={() => router.push("/twins")}
                className="glass-pill flex h-[50px] items-center gap-2.5 rounded-full border border-haze px-5 font-display text-[13px] font-medium text-ink transition-transform hover:scale-[1.02]"
                style={{ boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), 0 0 30px -10px ${glow}` }}
              >
                <span className="mr-1 flex gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: "#f5c563", boxShadow: "0 0 6px #f5c563" }} />
                  <span className="h-2 w-2 rounded-full" style={{ background: "#7fb9d4", boxShadow: "0 0 6px #7fb9d4" }} />
                  <span className="h-2 w-2 rounded-full" style={{ background: "#c4554d", boxShadow: "0 0 6px #c4554d" }} />
                </span>
                Compare twins
                <ArrowRight size={14} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Pull a sleep-hours figure from signal counts if present; else em-dash. */
function sleepFromTwin(twin) {
  const c = twin?.signal_counts ?? {};
  if (c.sleep_recorded || c.sleep_aligned_with_intention || c.sleep_below_intention) {
    // we only have counts, not hours — present count of nights tracked
    const n = c.sleep_recorded ?? c.sleep_aligned_with_intention ?? c.sleep_below_intention;
    return String(n);
  }
  return "—";
}

function screenFromTwin(twin) {
  const c = twin?.signal_counts ?? {};
  if (c.late_night_listening || c.tracks_played) {
    return String(c.late_night_listening ?? c.tracks_played);
  }
  return "—";
}

/** A single sleep/screen signal stat chip. */
function SignalStat({ icon, accent, value, unit, label }) {
  return (
    <div className="flex flex-1 items-center gap-2.5 rounded-[14px] border border-mist bg-surface-2 px-3 py-2.5">
      <span
        className="flex h-6 w-6 flex-none items-center justify-center rounded-full"
        style={{ background: `color-mix(in srgb, ${accent} 12%, transparent)`, color: accent }}
      >
        {icon}
      </span>
      <div>
        <div className="font-display text-[15px] leading-none text-ink">
          {value}
          {value !== "—" && unit && <small className="ml-0.5 font-mono text-[10px] text-ink-soft">{unit}</small>}
        </div>
        <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">{label}</div>
      </div>
    </div>
  );
}
