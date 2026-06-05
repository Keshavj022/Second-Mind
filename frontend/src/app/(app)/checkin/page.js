"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useSendCheckinMessage, useStartCheckin } from "@/api/hooks/useCheckin";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";
import { SchemaBadge } from "@/components/ui/Pill";
import { useTransparency } from "@/hooks/useTransparency";
import { TWIN_META } from "@/lib/twins";
import { cn } from "@/lib/cn";
import { CheckinHeaderOrb, LiveDot, TypingIndicator } from "./CheckinChrome";

const BEST = TWIN_META.best;

/** HH:MM in the user's locale — per-message + day-stamp timestamps. */
function clock(date) {
  return new Date(date).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}
function dayStamp(date) {
  return new Date(date).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

/**
 * Morning Check-in — a warm chat with the Best Self twin, grounded in retrieved rows.
 *
 * Header: gold CSS app-orb + "Best Self" + a green live "listening" dot + the twin's
 * rhythm in mono + a close (X) back home. A context-pill strip surfaces yesterday's
 * signals parsed from the opening message. Twin bubbles are .glass with a gold→green
 * left-rail glow and an asymmetric (small bottom-left) radius; user bubbles are a solid
 * dark surface, right-aligned with a small bottom-right radius. A typing indicator (three
 * pulsing gold dots) shows while the send mutation is pending. The list scrolls; the
 * input row (gold-gradient circular send orb + "End for today" ghost link) sticks to the
 * bottom. Cited rows open the transparency drawer.
 */
export default function CheckinPage() {
  const start = useStartCheckin();
  const send = useSendCheckinMessage();
  const { show } = useTransparency();
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  const startedAt = useRef(new Date());

  function onSuccess(res) {
    setSessionId(res.session_id);
    setMessages([{ role: "twin", text: res.opening_message, at: new Date() }]);
  }

  useEffect(() => {
    if (sessionId || start.isPending) return;
    start.mutate(undefined, { onSuccess });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, send.isPending]);

  // Send `text` to the twin: optimistic user bubble, then mutate. `optimistic`
  // is false on retry — the failed user bubble is already on screen, so we
  // only re-fire the mutation.
  function sendMessage(text, { optimistic = true } = {}) {
    if (!text || !sessionId || send.isPending) return;
    if (optimistic) {
      setMessages((m) => [...m, { role: "user", text, at: new Date() }]);
    }
    send.mutate(
      { sessionId, text },
      {
        onSuccess: (res) =>
          setMessages((m) => [
            ...m,
            { role: "twin", text: res.reply, cited: res.cited_rows, at: new Date() },
          ]),
      },
    );
  }

  function submit() {
    const text = input.trim();
    if (!text || !sessionId || send.isPending) return;
    setInput("");
    sendMessage(text);
  }

  // Surface yesterday's signals if the opening message references them (sleep / screen /
  // last thought). Purely presentational chrome — the chips only render when the opener
  // actually mentions the signal, so we never invent context the API didn't provide.
  const opener = messages[0]?.role === "twin" ? messages[0].text ?? "" : "";
  const contextPills = useMemo(() => buildContextPills(opener), [opener]);

  // The most recent user message — re-sent when a send fails (fix #2).
  const lastUserText = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "user") return messages[i].text;
    }
    return "";
  }, [messages]);

  if (start.isPending && messages.length === 0) {
    return <LoadingState mode="inner" label="Starting check-in" />;
  }
  if (start.isError && messages.length === 0) {
    return (
      <div className="container-portrait py-16">
        <ErrorState error={start.error} onRetry={() => start.mutate(undefined, { onSuccess })} />
      </div>
    );
  }

  const dayLabel = `${dayStamp(startedAt.current)} · ${clock(startedAt.current)}`;

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col">
      <Styles />

      <div className="mx-auto flex min-h-[calc(100vh-56px)] w-full max-w-[1400px] flex-col px-5 md:px-10 lg:px-16">
        {/* ── Header ── */}
        <header
          className="grid items-center gap-3 border-b border-mist py-4"
          style={{ gridTemplateColumns: "auto 1fr auto" }}
        >
          <CheckinHeaderOrb />
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="flex items-center gap-2 font-display text-body-lg font-medium text-ink">
              {BEST.label}
              <LiveDot />
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">
              listening · {BEST.rhythm} rhythm
            </div>
          </div>
          <Link
            href="/"
            aria-label="Close check-in"
            className="flex h-9 w-9 items-center justify-center justify-self-end rounded-full border border-mist text-ink-faint backdrop-blur transition-colors hover:border-haze hover:text-ink"
            style={{ background: "var(--surface-4)" }}
          >
            <X size={15} strokeWidth={1.5} />
          </Link>
        </header>

        {/* ── Context strip ── */}
        {contextPills.length > 0 && (
          <section className="flex flex-col gap-2 border-b border-mist py-3">
            <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink-ghost">
              synthesized from yesterday&apos;s signals
            </div>
            <div className="flex gap-1.5 overflow-hidden">
              {contextPills.map((p, i) => (
                <span
                  key={i}
                  title={p.title}
                  className={cn(
                    "glass-pill inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] tracking-[0.04em] text-ink-faint",
                    p.kind === "thought" && "flex-1 font-body text-[11px] font-light",
                  )}
                >
                  <span className="shrink-0 text-ink-ghost">{p.icon}</span>
                  {p.kind === "thought" ? (
                    <span className="truncate text-ink-soft">{p.label}</span>
                  ) : (
                    <span className="whitespace-nowrap">
                      <b className="font-medium text-ink">{p.value}</b>
                      {p.label}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* ── Chat scroll ── */}
        <main className="flex flex-1 flex-col gap-2.5 overflow-y-auto py-5">
          <div className="self-center pb-1 font-mono text-[9px] uppercase tracking-[0.24em] text-ink-ghost">
            {dayLabel}
          </div>

          {messages.map((m, i) => {
            const isUser = m.role === "user";
            return (
              <div key={i} className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
                <div className={cn("flex max-w-[min(80%,46rem)] flex-col", isUser ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "checkin-bubble text-[14.5px] font-light leading-[1.55]",
                      isUser ? "checkin-bubble-user" : "checkin-bubble-twin glass",
                    )}
                  >
                    {m.text}
                  </div>

                  {m.cited?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.cited.map((c, j) => (
                        <button
                          key={j}
                          type="button"
                          onClick={() =>
                            show({
                              title: "Cited row",
                              explanation: c.summary ?? undefined,
                              twin: "best",
                              sql: c.sql ?? undefined,
                              sources: c.source ? [c.source] : undefined,
                              citations: [c],
                            })
                          }
                          className="transition-opacity hover:opacity-80"
                        >
                          {c.source ? (
                            <SchemaBadge schema={c.source} />
                          ) : (
                            <span className="font-mono text-caption text-ink-faint underline decoration-dotted">
                              evidence
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div
                    className={cn(
                      "mt-0.5 px-1 font-mono text-[9px] uppercase tracking-[0.16em] text-ink-ghost",
                      isUser && "text-right",
                    )}
                  >
                    {clock(m.at)}
                  </div>
                </div>
              </div>
            );
          })}

          {send.isPending && (
            <div className="flex w-full justify-start">
              <TypingIndicator />
            </div>
          )}

          <div ref={endRef} />
        </main>

        {/* ── Input bar ── */}
        <footer
          className="sticky bottom-0 z-10 border-t border-mist pb-2 pt-3 backdrop-blur"
          style={{ background: "linear-gradient(0deg, color-mix(in srgb, var(--void) 60%, transparent), transparent)" }}
        >
          {send.isError && (
            <div className="flex items-center justify-between gap-3 pb-2 pl-1">
              <p className="text-caption text-[var(--danger)]">
                {send.error?.message ?? "That message didn't send."}
              </p>
              {lastUserText && (
                <button
                  type="button"
                  onClick={() => sendMessage(lastUserText, { optimistic: false })}
                  disabled={send.isPending}
                  className="shrink-0 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--danger)] underline decoration-dotted transition-opacity hover:opacity-80 disabled:opacity-40"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          <div
            className="flex items-end gap-2 rounded-[22px] border border-mist py-1.5 pl-4 pr-1.5 transition-colors focus-within:border-haze"
            style={{
              background: "var(--surface-4)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.04), 0 0 24px -10px var(--best-glow)",
            }}
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              rows={1}
              aria-label="Message your Best Self"
              placeholder={`say something to your ${BEST.label}…`}
              className="max-h-32 min-h-[2.25rem] flex-1 resize-none bg-transparent py-2 font-body text-[14px] font-light leading-snug text-ink outline-none placeholder:text-ink-faint"
            />
            <button
              type="button"
              onClick={submit}
              disabled={!input.trim() || send.isPending || !sessionId}
              aria-label="Send"
              className="checkin-send relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-opacity disabled:opacity-40"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </div>

          <div className="pt-2.5 text-center">
            <Link
              href="/"
              className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-faint transition-colors hover:text-ink-soft"
            >
              End for today
            </Link>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ── Context-pill extraction ──────────────────────────────────────────────
 * The opening message is twin-authored prose. We surface a chip only when the
 * opener actually references the signal, so we never fabricate context. */
function buildContextPills(text) {
  if (!text) return [];
  const pills = [];

  const sleep = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b[^.]{0,18}sleep|slept\s+(?:about\s+)?(\d+(?:\.\d+)?|\w+)\s*hours?/i);
  if (/slept|sleep|hours? of sleep|rest/i.test(text)) {
    const num = sleep?.[1] ?? sleep?.[2];
    pills.push({
      kind: "stat",
      icon: <MoonIcon />,
      value: num ? `${num} ` : "",
      label: "h sleep",
      title: "sleep",
    });
  }

  if (/screen|scroll|youtube|phone|late[- ]night|watch time/i.test(text)) {
    pills.push({
      kind: "stat",
      icon: <ScreenIcon />,
      value: "",
      label: "screen time",
      title: "screen time",
    });
  }

  if (/wrote|you said|you mentioned|your (?:last )?thought|"[^"]+"/i.test(text)) {
    const quoted = text.match(/"([^"]+)"/);
    if (quoted) {
      pills.push({ kind: "thought", icon: <ThoughtIcon />, label: `"${quoted[1]}"`, title: "your last thought" });
    }
  }

  return pills;
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.5A9 9 0 1 1 11.5 3a7 7 0 0 0 9.5 9.5z" />
    </svg>
  );
}
function ScreenIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3" width="16" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}
function ThoughtIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12c0-4 4-7 8-7s8 3 8 7-4 7-8 7c-1.5 0-3-.4-4-1l-4 1 1-3.5c-.6-1-1-2.2-1-3.5z" />
    </svg>
  );
}

/**
 * Scoped CSS for the pieces inline styles can't express: bubble pseudo-element rails,
 * the gold send-orb gradient, and the live/typing keyframes (the base `orb-pulse`,
 * `twinkle`, `breathe` keyframes live in globals.css and are reused as-is).
 */
function Styles() {
  return (
    <style>{`
      @keyframes live-pulse {
        0% { transform: scale(0.6); opacity: 1; }
        100% { transform: scale(1.8); opacity: 0; }
      }
      @keyframes checkin-typing {
        0%, 60%, 100% { transform: translateY(0); opacity: 0.55; }
        30% { transform: translateY(-3px); opacity: 1; }
      }
      @keyframes checkin-cta-pulse {
        0%, 100% { opacity: 0.5; transform: scale(1); }
        50% { opacity: 1; transform: scale(1.1); }
      }

      .checkin-bubble {
        position: relative;
        padding: 12px 14px 13px;
        max-width: 100%;
        letter-spacing: -0.002em;
      }

      /* Twin bubble — .glass base + gold→green left-rail glow + asymmetric radius */
      .checkin-bubble-twin {
        color: #d4d8e2;
        border-radius: 18px;
        border-bottom-left-radius: 6px;
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,0.05),
          0 0 24px -6px var(--best-glow),
          0 0 50px -12px color-mix(in srgb, var(--best-inflect) 22%, transparent);
      }
      .checkin-bubble-twin::before {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        background: radial-gradient(120px 60px at 0% 0%, var(--best-glow), transparent 70%);
        opacity: 0.28;
        pointer-events: none;
      }
      .checkin-bubble-twin::after {
        content: "";
        position: absolute;
        left: 0; top: 14px; bottom: 14px;
        width: 1.5px;
        background: linear-gradient(180deg, transparent, var(--best), var(--best-inflect), transparent);
        border-radius: 2px;
        box-shadow: 0 0 6px var(--best-glow);
        opacity: 0.55;
      }

      /* User bubble — solid dark surface, small bottom-right radius */
      .checkin-bubble-user {
        color: var(--ink);
        background: linear-gradient(180deg, var(--surface-6), var(--surface-4));
        border: 1px solid var(--haze);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border-radius: 18px;
        border-bottom-right-radius: 6px;
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,0.10),
          0 10px 20px -10px rgba(0,0,0,0.4);
      }

      /* Typing indicator dots */
      .checkin-typing span {
        width: 5px; height: 5px;
        border-radius: 50%;
        background: var(--best);
        box-shadow: 0 0 6px var(--best-glow);
        animation: checkin-typing 1.4s ease-in-out infinite;
      }
      .checkin-typing span:nth-child(2) { animation-delay: 0.15s; }
      .checkin-typing span:nth-child(3) { animation-delay: 0.30s; }

      /* Gold-gradient circular send orb */
      .checkin-send {
        color: #2a1c08;
        background:
          radial-gradient(circle at 30% 25%, var(--best-glow), transparent 45%),
          radial-gradient(120% 200% at 50% 0%, var(--best) 0%, #c4934a 70%, var(--best-deep) 100%);
        box-shadow:
          inset 0 1px 0 rgba(255,255,255,0.5),
          inset 0 -3px 8px rgba(0,0,0,0.25),
          0 0 16px var(--best-glow),
          0 0 30px color-mix(in srgb, var(--best-inflect) 22%, transparent);
      }
      .checkin-send::after {
        content: "";
        position: absolute;
        inset: -6px;
        border-radius: 50%;
        background: radial-gradient(closest-side, var(--best-glow), transparent 70%);
        z-index: -1;
        animation: checkin-cta-pulse 3s ease-in-out infinite;
      }
      .checkin-send:disabled::after { animation: none; opacity: 0; }

      @media (prefers-reduced-motion: reduce) {
        .checkin-typing span,
        .checkin-send::after { animation: none !important; }
      }
    `}</style>
  );
}
