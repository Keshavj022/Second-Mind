"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useSubmitDemographics } from "@/api/hooks/useOnboarding";
import { useOnboardingStore } from "@/store/onboardingStore";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Button } from "@/components/ui/Button";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";
import { ErrorState } from "@/components/shared/ErrorState";

// Small set of glass-pill gender choices (free-form select is overkill here).
const GENDERS = [
  { value: "Woman", label: "Woman" },
  { value: "Man", label: "Man" },
  { value: "Non-binary", label: "Non-binary" },
  { value: "Prefer not to say", label: "Prefer not to say" },
];

// Shared field-label styling: Space Grotesk, quiet, uppercase-ish caption.
const LABEL = "font-display text-caption font-medium tracking-[0.04em] text-ink-soft";
// Shared .glass input chrome.
const INPUT =
  "glass w-full bg-transparent px-4 py-3 text-body text-ink outline-none transition-all duration-200 placeholder:text-ink-ghost focus:border-haze";

/**
 * Demographics — the first content step after Welcome. Collects the basics
 * (name required; everything else optional) and POSTs to /onboarding/demographics,
 * then advances to the personality test. Mirrors the values-page form-step shape.
 */
export default function AboutPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const demographics = useOnboardingStore((s) => s.demographics);
  const setDemographic = useOnboardingStore((s) => s.setDemographic);
  const setResult = useOnboardingStore((s) => s.setDemographicsResult);
  const submit = useSubmitDemographics();

  const nameOk = demographics.name.trim().length > 0;

  function continueToPersonality() {
    if (!nameOk) return;
    // DOB optional; the native date input already yields YYYY-MM-DD. Send null when blank.
    const body = {
      name: demographics.name.trim(),
      dob: demographics.dob || null,
      gender: demographics.gender || null,
      occupation: demographics.occupation.trim() || null,
      location: demographics.location.trim() || null,
    };
    submit.mutate(body, {
      onSuccess: (res) => {
        setResult(res);
        router.push("/onboarding/personality");
      },
    });
  }

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="container-portrait flex flex-col gap-8"
    >
      <div className="flex flex-col items-center text-center">
        <OnboardingOrb twin="present" height={170} />
        <h2 className="mt-2 font-display text-display-xl text-ink">First, the basics.</h2>
        <p className="mt-2 max-w-md text-body-lg text-ink-faint">
          A few facts to ground your mind map. Only your name is required — the rest sharpens the
          picture.
        </p>
      </div>

      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          continueToPersonality();
        }}
      >
        {/* Name (required) */}
        <label className="flex flex-col gap-2">
          <span className={LABEL}>
            Name <span className="text-[var(--present)]">*</span>
          </span>
          <input
            type="text"
            value={demographics.name}
            onChange={(e) => setDemographic("name", e.target.value)}
            autoFocus
            required
            placeholder="What should your twins call you?"
            className={INPUT}
            aria-label="Name"
          />
        </label>

        {/* Date of birth (optional; native picker emits YYYY-MM-DD) */}
        <label className="flex flex-col gap-2">
          <span className={LABEL}>Date of birth</span>
          <input
            type="date"
            value={demographics.dob}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDemographic("dob", e.target.value)}
            className={`${INPUT} [color-scheme:dark]`}
            aria-label="Date of birth"
          />
        </label>

        {/* Gender (optional; glass-pill choices, toggle off to clear) */}
        <div className="flex flex-col gap-2">
          <span className={LABEL}>Gender</span>
          <div className="flex flex-wrap gap-2">
            {GENDERS.map((g) => {
              const selected = demographics.gender === g.value;
              return (
                <button
                  key={g.value}
                  type="button"
                  onClick={() => setDemographic("gender", selected ? "" : g.value)}
                  aria-pressed={selected}
                  className="glass-pill px-3.5 py-2 font-display text-caption font-medium transition-all duration-200"
                  style={{
                    color: selected ? "var(--ink)" : "var(--ink-soft)",
                    borderColor: selected
                      ? "color-mix(in srgb, var(--present) 55%, var(--mist))"
                      : "var(--mist)",
                    background: selected
                      ? "color-mix(in srgb, var(--present) 18%, var(--surface-4))"
                      : "var(--surface-4)",
                    boxShadow: selected ? "0 0 18px -6px var(--present)" : "none",
                  }}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Occupation (optional) */}
        <label className="flex flex-col gap-2">
          <span className={LABEL}>Occupation</span>
          <input
            type="text"
            value={demographics.occupation}
            onChange={(e) => setDemographic("occupation", e.target.value)}
            placeholder="What do you spend your days on?"
            className={INPUT}
            aria-label="Occupation"
          />
        </label>

        {/* Location (optional) */}
        <label className="flex flex-col gap-2">
          <span className={LABEL}>Location</span>
          <input
            type="text"
            value={demographics.location}
            onChange={(e) => setDemographic("location", e.target.value)}
            placeholder="City, country"
            className={INPUT}
            aria-label="Location"
          />
        </label>

        <div className="mt-2 flex items-center justify-center gap-3">
          <Button variant="ghost" size="lg" type="button" onClick={() => router.push("/onboarding/welcome")}>
            Back
          </Button>
          <Button
            variant="glow"
            size="lg"
            accent="var(--present)"
            type="submit"
            disabled={!nameOk || submit.isPending}
          >
            {submit.isPending ? "Saving…" : "Continue →"}
          </Button>
        </div>
      </form>

      {submit.isError && <ErrorState error={submit.error} />}
    </motion.div>
  );
}
