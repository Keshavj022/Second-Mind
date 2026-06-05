"use client";

import { useRouter } from "next/navigation";
import { usePersonalityItems, useSubmitPersonality } from "@/api/hooks/useOnboarding";
import { useOnboardingStore } from "@/store/onboardingStore";
import { Button } from "@/components/ui/Button";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";

const ACCENT = "var(--best)";

/**
 * BFI-2-S as a single vertical LIST: the stem ("I am someone who…") is shown once at the top,
 * then all items render together, each with a 5-point Likert row. Answers are tracked in the
 * onboarding store keyed by item_id (so a refresh mid-quiz keeps progress). A sticky footer
 * submits the full responses array once every item is answered, then routes to values.
 * Scoring is the backend's job.
 */
export default function PersonalityPage() {
  const router = useRouter();
  const { data, isPending, isError, error, refetch } = usePersonalityItems();
  const answers = useOnboardingStore((s) => s.personality);
  const setAnswer = useOnboardingStore((s) => s.setPersonalityAnswer);
  const setResult = useOnboardingStore((s) => s.setPersonalityResult);
  const submit = useSubmitPersonality();

  if (isPending) return <LoadingState mode="inner" />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return null;

  const items = data.items ?? [];
  const total = items.length;
  const answeredCount = items.filter((it) => answers[it.item_id]).length;
  const answeredAll = total > 0 && answeredCount === total;

  // Scale ends, e.g. "Disagree strongly" … "Agree strongly".
  const min = data.scale_min ?? 1;
  const max = data.scale_max ?? 5;
  const labels = data.scale_labels ?? {};
  const lowLabel = labels[String(min)] ?? "Disagree";
  const highLabel = labels[String(max)] ?? "Agree";
  const scale = [];
  for (let n = min; n <= max; n += 1) scale.push(n);

  async function finish() {
    if (!answeredAll || submit.isPending) return;
    const responses = items.map((it) => ({ item_id: it.item_id, value: answers[it.item_id] }));
    const res = await submit.mutateAsync({ responses });
    setResult(res);
    router.push("/onboarding/values");
  }

  return (
    <div className="container-portrait flex flex-col gap-8 pb-32">
      {/* Hero: orb + the stem, shown once. */}
      <div className="flex flex-col items-center text-center">
        <OnboardingOrb twin="best" height={150} />
        <h2 className="mt-2 font-display text-display-xl leading-tight text-ink">{data.stem}</h2>
        <p className="mt-2 text-body-lg text-ink-faint">
          Rate each statement from {min} ({lowLabel.toLowerCase()}) to {max} ({highLabel.toLowerCase()}).
        </p>
      </div>

      {/* The 15-item list. */}
      <ol className="flex flex-col gap-3">
        {items.map((it, i) => {
          const value = answers[it.item_id] ?? null;
          const groupId = `likert-${it.item_id}`;
          return (
            <li key={it.item_id} className="glass p-4 sm:p-5">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-caption tabular text-ink-faint">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="flex-1 text-body-lg text-ink">{it.text}</p>
              </div>

              <div
                role="radiogroup"
                aria-label={it.text}
                className="mt-4 flex items-center justify-between gap-2"
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                    e.preventDefault();
                    setAnswer(it.item_id, Math.min(max, (value ?? min - 1) + 1));
                  } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                    e.preventDefault();
                    setAnswer(it.item_id, Math.max(min, (value ?? max + 1) - 1));
                  }
                }}
              >
                <span className="hidden w-16 shrink-0 text-right text-caption leading-tight text-ink-faint sm:block">
                  {lowLabel}
                </span>
                <div className="flex flex-1 items-center justify-center gap-2 sm:gap-3">
                  {scale.map((n) => {
                    const sel = value === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={sel}
                        aria-label={`${n} of ${max}${labels[String(n)] ? ` — ${labels[String(n)]}` : ""}`}
                        // Only the selected radio (or the first if none) is in the tab order;
                        // arrow keys move within the group (standard radiogroup pattern).
                        tabIndex={sel || (value === null && n === min) ? 0 : -1}
                        name={groupId}
                        onClick={() => setAnswer(it.item_id, n)}
                        className="grid h-11 w-11 place-items-center rounded-full border-2 text-body font-medium transition-all duration-200 hover:scale-105"
                        style={{
                          borderColor: sel
                            ? ACCENT
                            : "color-mix(in srgb, var(--ink-soft) 40%, transparent)",
                          background: sel ? ACCENT : "var(--surface-6)",
                          color: sel ? "var(--void)" : "var(--ink-faint)",
                          boxShadow: sel ? "0 0 20px -2px var(--best)" : "none",
                          transform: sel ? "scale(1.08)" : "scale(1)",
                        }}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
                <span className="hidden w-16 shrink-0 text-left text-caption leading-tight text-ink-faint sm:block">
                  {highLabel}
                </span>
              </div>
            </li>
          );
        })}
      </ol>

      {submit.isError && <ErrorState error={submit.error} />}

      {/* Sticky footer: progress + the primary CTA, enabled only when all are answered. */}
      <div className="fixed inset-x-0 bottom-0 z-20 px-6 pb-6 pt-3">
        <div className="container-portrait glass flex items-center justify-between gap-4 px-5 py-3">
          <span className="font-mono text-caption uppercase tracking-[0.18em] text-ink-faint">
            {answeredCount} / {total} answered
          </span>
          <Button
            variant="glow"
            size="lg"
            accent={ACCENT}
            disabled={!answeredAll || submit.isPending}
            onClick={finish}
          >
            {submit.isPending ? "Scoring…" : "See my map →"}
          </Button>
        </div>
      </div>
    </div>
  );
}
