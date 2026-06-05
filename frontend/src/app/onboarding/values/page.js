"use client";

import { useRouter } from "next/navigation";
import { useSubmitValues, useValuesItems } from "@/api/hooks/useOnboarding";
import { useOnboardingStore } from "@/store/onboardingStore";
import { Button } from "@/components/ui/Button";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";

/**
 * Schwartz values inventory. The backend's items endpoint defines the scale (1..max);
 * we render a slider per value ("Rate" presentation).
 */
export default function ValuesPage() {
  const router = useRouter();
  const { data, isPending, isError, error, refetch } = useValuesItems();
  const values = useOnboardingStore((s) => s.values);
  const setValue = useOnboardingStore((s) => s.setValue);
  const setResult = useOnboardingStore((s) => s.setValuesResult);
  const submit = useSubmitValues();

  if (isPending) return <LoadingState mode="inner" />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (!data) return null;

  const min = data.scale_min;
  const max = data.scale_max;
  const mid = Math.round((min + max) / 2);

  function finish() {
    const rankings = data.items.map((it) => ({
      value_name: it.value_name,
      score: values[it.value_name] ?? mid,
    }));
    submit.mutate(
      { rankings },
      {
        onSuccess: (res) => {
          setResult(res.values);
          router.push("/onboarding/identity");
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-center text-center">
        <OnboardingOrb twin="best" height={170} />
        <h2 className="mt-2 font-display text-display-xl text-ink">What do you value?</h2>
        <p className="mt-2 text-body-lg text-ink-faint">
          Rate how much each is like you, from {min} to {max}.
        </p>
      </div>

      <div className="space-y-5">
        {data.items.map((it) => {
          const v = values[it.value_name] ?? mid;
          return (
            <div key={it.value_name} className="rounded-xl border border-mist bg-deep/40 p-4">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-body font-medium text-ink">{it.value_name}</span>
                <span className="tabular text-caption text-ink-faint">{v}</span>
              </div>
              <p className="mb-3 text-caption text-ink-faint">{it.description}</p>
              <input
                type="range"
                min={min}
                max={max}
                value={v}
                onChange={(e) => setValue(it.value_name, Number(e.target.value))}
                className="w-full accent-[var(--best)]"
                aria-label={`Rate ${it.value_name}`}
              />
            </div>
          );
        })}
      </div>

      <div className="flex justify-center gap-3">
        <Button variant="ghost" size="lg" onClick={() => router.push("/onboarding/personality")}>
          Back
        </Button>
        <Button variant="glow" size="lg" accent="var(--best)" disabled={submit.isPending} onClick={finish}>
          {submit.isPending ? "Saving…" : "Continue →"}
        </Button>
      </div>
      {submit.isError && <ErrorState error={submit.error} />}
    </div>
  );
}
