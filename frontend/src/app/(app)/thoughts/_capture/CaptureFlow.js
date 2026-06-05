"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useCreateThought } from "@/api/hooks/useThoughts";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { detectMood, wordCount } from "./mood";
import { MoodChips } from "./MoodChips";
import { TwinVoices } from "./TwinVoices";

/**
 * The 3-state Capture surface.
 *   STATE 1 (empty)   — breathing prompt + glowing baseline + faux caret + disabled Release.
 *   STATE 2 (writing) — edge-aura, auto-detected mood chips, active gradient "Release →".
 *   STATE 3 (after)   — "Three voices" (user quote + 3 staggered twin cards) OR, if the
 *                       capture came back witness_only, a quiet "Registered." acknowledgement.
 * Witness-only "stays silent" path is honored: no twin voices, just the ack.
 */
export function CaptureFlow({ onCaptured }) {
  const [content, setContent] = useState("");
  const [result, setResult] = useState(null); // ThoughtCaptureResult once submitted
  const taRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const create = useCreateThought();

  const words = wordCount(content);
  const mood = useMemo(() => detectMood(content), [content]);
  const writing = content.trim().length > 0 && !result;
  const showVoices = result && !result.witness_only && (result.twin_responses?.length ?? 0) > 0;

  function submit() {
    const text = content.trim();
    if (!text || create.isPending) return;
    create.mutate(text, {
      onSuccess: (res) => {
        setResult({ ...res, content: text });
        onCaptured?.(res);
      },
    });
  }

  function reset() {
    setResult(null);
    setContent("");
    create.reset();
    requestAnimationFrame(() => taRef.current?.focus());
  }

  // ============================ STATE 3 — after submit ============================
  if (result) {
    return (
      <div className="relative flex flex-col gap-6">
        {showVoices ? (
          <TwinVoices
            thought={result.content}
            responses={result.twin_responses}
            reduceMotion={reduceMotion}
          />
        ) : (
          // Witness-only "stays silent" path — quiet acknowledgement, no voices.
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, ease: [0.2, 0.7, 0.2, 1] }}
            className="glass flex flex-col items-center gap-3 px-8 py-14 text-center"
          >
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-full"
              style={{
                background: "var(--present)",
                boxShadow: "0 0 14px var(--present)",
                animation: reduceMotion ? "none" : "orb-pulse 4.2s ease-in-out infinite",
              }}
            />
            <p className="font-display text-display text-ink">
              {result.acknowledgement ?? "Registered."}
            </p>
            <p className="max-w-sm font-body text-body text-ink-faint">
              Some things only need to be witnessed. This one was kept in silence and folded into
              the next synthesis.
            </p>
          </motion.div>
        )}

        <div className="flex justify-center">
          <button
            onClick={reset}
            className="glass-pill inline-flex h-12 items-center gap-2.5 rounded-full border-mist px-6 font-display text-[13px] font-medium text-ink transition-colors hover:border-haze"
            style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 0 30px -8px var(--present)" }}
          >
            Save &amp; continue
            <ArrowRight size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    );
  }

  // ===================== STATE 1 (empty) + STATE 2 (writing) =====================
  return (
    <div className="relative">
      {/* prompt-breathe lives in the mockup but not in (locked) globals.css — scope it here. */}
      <style jsx global>{`
        @keyframes prompt-breathe {
          0%,
          100% {
            opacity: 0.55;
            letter-spacing: -0.025em;
          }
          50% {
            opacity: 1;
            letter-spacing: -0.02em;
          }
        }
      `}</style>
      {/* STATE 2 edge-aura */}
      <AnimatePresence>
        {writing && !reduceMotion && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="pointer-events-none absolute -inset-6 -z-10"
            style={{
              background:
                "radial-gradient(60% 30% at 0% 0%, rgba(127,185,212,0.14), transparent 70%), radial-gradient(60% 30% at 100% 0%, rgba(245,197,99,0.10), transparent 70%), radial-gradient(80% 40% at 50% 110%, rgba(196,85,77,0.16), transparent 70%), radial-gradient(50% 25% at 100% 60%, rgba(127,185,212,0.10), transparent 70%)",
              animation: "cta-breathe 6s ease-in-out infinite",
            }}
          />
        )}
      </AnimatePresence>

      <div
        className="glass relative flex min-h-[340px] flex-col p-6 transition-shadow duration-500"
        style={
          writing
            ? {
                boxShadow:
                  "inset 0 1px 0 rgba(255,255,255,0.06), 0 30px 60px -30px rgba(0,0,0,0.6), 0 0 60px -12px var(--present)",
                borderColor: "var(--haze)",
              }
            : undefined
        }
      >
        {/* header counter */}
        <div className="mb-4 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-ink-faint">
          <span>capture</span>
          <span>
            <b className="font-medium text-ink-soft">{words}</b> · words
          </span>
        </div>

        {/* STATE 1 breathing prompt when empty */}
        <div className="relative flex flex-1 flex-col">
          {!writing && (
            <div className="flex flex-1 flex-col items-center justify-center gap-9 py-8">
              <p
                className="m-0 text-center font-display text-[30px] font-light leading-[1.18] tracking-[-0.025em] text-ink-faint"
                style={{ animation: reduceMotion ? "none" : "prompt-breathe 5s ease-in-out infinite" }}
              >
                What&apos;s on your mind?
              </p>
              <span
                aria-hidden
                className="h-7 w-px"
                style={{
                  background: "linear-gradient(180deg, rgba(127,185,212,0.4), rgba(127,185,212,1))",
                  boxShadow: "0 0 10px rgba(127,185,212,0.7)",
                  animation: reduceMotion ? "none" : "caret-blink 1.1s ease-in-out infinite",
                }}
              />
            </div>
          )}

          {/* The real editable surface. Transparent textarea overlays the prompt when empty
              so a click anywhere starts writing; once text exists, STATE 2 layout shows. */}
          <textarea
            ref={taRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            aria-label="Capture a thought"
            placeholder=""
            className={
              writing
                ? "min-h-[180px] flex-1 resize-none bg-transparent font-display text-[22px] font-light leading-[1.42] tracking-[-0.015em] text-ink outline-none placeholder:text-ink-ghost"
                : "absolute inset-0 h-full w-full resize-none bg-transparent text-center font-display text-[22px] text-transparent caret-transparent outline-none"
            }
          />

          {/* baseline glow */}
          <div
            aria-hidden
            className="mt-3 h-px w-full"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(127,185,212,0.55) 30%, rgba(127,185,212,0.6) 50%, rgba(127,185,212,0.55) 70%, transparent)",
              boxShadow: "0 0 12px rgba(127,185,212,0.4)",
              opacity: writing ? 0.55 : 0.7,
            }}
          />
        </div>

        {/* STATE 2 mood chips */}
        <AnimatePresence>
          {writing && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              className="mt-5"
            >
              <MoodChips active={mood} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Release button */}
        <button
          onClick={submit}
          disabled={!writing || create.isPending}
          className="mt-5 flex h-14 w-full items-center justify-center gap-2.5 rounded-[18px] font-display text-[15px] font-medium transition-all duration-300 disabled:cursor-not-allowed"
          style={
            writing
              ? {
                  color: "#06121b",
                  background:
                    "radial-gradient(120% 200% at 50% 0%, #b8e0e8 0%, #7fb9d4 35%, #5a96b3 100%)",
                  boxShadow:
                    "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -8px 16px rgba(255,255,255,0.18), inset 0 -1px 0 rgba(0,0,0,0.2), 0 0 24px rgba(127,185,212,0.45), 0 0 60px rgba(127,185,212,0.3)",
                }
              : {
                  color: "var(--ink-faint)",
                  background: "var(--surface-4)",
                  border: "1px solid var(--mist)",
                }
          }
        >
          {create.isPending ? "Releasing…" : "Release"}
          {writing && !create.isPending && <ArrowRight size={14} strokeWidth={1.6} />}
        </button>

        {create.isError && (
          <p className="mt-3 text-center text-caption text-[var(--danger)]">
            {create.error?.message ?? "Could not release that thought."}
          </p>
        )}
      </div>
    </div>
  );
}
