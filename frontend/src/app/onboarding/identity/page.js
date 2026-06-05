"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useSubmitIdentity } from "@/api/hooks/useOnboarding";
import { useOnboardingStore } from "@/store/onboardingStore";
import { Button } from "@/components/ui/Button";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";
import { ErrorState } from "@/components/shared/ErrorState";
import { TWIN_META } from "@/lib/twins";

const PROMPTS = [
  { key: "best", text: "Describe the person you want to become." },
  { key: "present", text: "Describe who you are today, honestly." },
  { key: "shadow", text: "Describe who you fear becoming if you drift." },
];

// Tap-to-insert suggestion chips per prompt (from the onboarding mockup).
const SUGGESTIONS = {
  best: ["Read every day", "Be calmer", "Stop scrolling at night", "Move daily"],
  present: ["often tired", "curious", "restless", "overworked", "avoidant"],
  shadow: [],
};

/** Three free-text identity prompts, one screen each, notebook-like. */
export default function IdentityPage() {
  const router = useRouter();
  const identity = useOnboardingStore((s) => s.identity);
  const setIdentity = useOnboardingStore((s) => s.setIdentity);
  const setMindMapId = useOnboardingStore((s) => s.setMindMapId);
  const submit = useSubmitIdentity();
  const [step, setStep] = useState(0);

  const prompt = PROMPTS[step];
  const value = identity[prompt.key];
  const isLast = step === PROMPTS.length - 1;
  const suggestions = SUGGESTIONS[prompt.key] ?? [];

  // Tap a chip to append its phrase into the current prompt's free text.
  function insertChip(word) {
    const trimmed = value.trim();
    const next = trimmed ? `${trimmed.replace(/[.,;]\s*$/, "")}. ${word}.` : `${word}.`;
    setIdentity(prompt.key, next);
  }

  async function next() {
    if (step < PROMPTS.length - 1) {
      setStep((s) => s + 1);
      return;
    }
    const res = await submit.mutateAsync({
      best: identity.best,
      present: identity.present,
      shadow: identity.shadow,
    });
    setMindMapId(res.mind_map_id);
    router.push("/onboarding/connect");
  }

  return (
    <div className="container-portrait flex min-h-[70vh] flex-col items-center gap-6 md:max-w-xl">
      <AnimatePresence mode="wait">
        <motion.div
          key={prompt.key}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="flex w-full flex-1 flex-col items-center gap-5"
        >
          <OnboardingOrb twin={prompt.key} height={220} />
          <span
            className="font-mono text-caption uppercase tracking-[0.2em]"
            style={{ color: TWIN_META[prompt.key].base }}
          >
            {TWIN_META[prompt.key].label}
          </span>
          <h2 className="max-w-2xl text-center font-display text-display-xl leading-tight text-ink">
            {prompt.text}
          </h2>

          {/* Shadow step: a gentle, dashed-border reassurance note. */}
          {prompt.key === "shadow" && (
            <div className="w-full max-w-xl rounded-2xl border border-dashed border-mist bg-surface-2 px-4 py-3 text-center text-body font-light leading-relaxed text-ink-soft">
              We hold this <strong className="font-medium text-ink">gently</strong>. It only exists so
              the others can grow.
            </div>
          )}

          <div
            className="w-full max-w-xl rounded-2xl border bg-deep/60 p-5 backdrop-blur-md transition-all duration-300"
            style={{
              borderColor: `color-mix(in srgb, ${TWIN_META[prompt.key].base} 35%, transparent)`,
              boxShadow: `0 0 40px -16px ${TWIN_META[prompt.key].base}, inset 0 1px 0 rgba(255,255,255,0.04)`,
            }}
          >
            <textarea
              value={value}
              onChange={(e) => setIdentity(prompt.key, e.target.value)}
              autoFocus
              rows={6}
              placeholder="Write freely…"
              className="h-44 w-full resize-none bg-transparent text-center font-display text-display leading-relaxed text-ink outline-none placeholder:text-ink-ghost"
            />
          </div>

          {/* Tap-to-insert suggestion chips (Best + Present). Best chips carry a + icon. */}
          {suggestions.length > 0 && (
            <div className="flex w-full max-w-xl flex-wrap justify-center gap-2">
              {suggestions.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => insertChip(word)}
                  className="glass-pill inline-flex items-center gap-1.5 px-3.5 py-2 font-display text-caption font-medium text-ink-soft transition-all duration-200 hover:text-ink"
                  style={{
                    borderColor: `color-mix(in srgb, ${TWIN_META[prompt.key].base} 30%, var(--mist))`,
                  }}
                >
                  {prompt.key === "best" && (
                    <svg
                      viewBox="0 0 24 24"
                      className="h-3 w-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  )}
                  {word}
                </button>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="flex w-full max-w-xl items-center justify-between">
        <Button
          variant="ghost"
          size="lg"
          onClick={() => (step === 0 ? router.push("/onboarding/values") : setStep((s) => s - 1))}
        >
          Back
        </Button>
        <span className="font-mono text-caption text-ink-faint">
          {step + 1} / {PROMPTS.length}
        </span>
        {isLast ? (
          // Final identity step — multi-color "Awaken your twins" gradient CTA.
          <Button
            variant="glow"
            size="lg"
            disabled={!value.trim() || submit.isPending}
            onClick={next}
            className="text-ink"
            style={{
              background:
                "linear-gradient(120deg, color-mix(in srgb, var(--best) 78%, transparent) 0%, color-mix(in srgb, var(--present) 78%, transparent) 50%, color-mix(in srgb, var(--shadow) 82%, transparent) 100%), #1a1a2a",
              backgroundBlendMode: "screen",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.3), 0 0 28px -6px var(--present), 0 0 44px -10px var(--best)",
            }}
          >
            {submit.isPending ? "Awakening…" : "Awaken your twins →"}
          </Button>
        ) : (
          <Button
            variant="glow"
            size="lg"
            accent={TWIN_META[prompt.key].base}
            disabled={!value.trim() || submit.isPending}
            onClick={next}
          >
            Next →
          </Button>
        )}
      </div>
      {submit.isError && <ErrorState error={submit.error} />}
    </div>
  );
}
