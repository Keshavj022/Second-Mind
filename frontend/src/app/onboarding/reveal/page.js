"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useCompleteOnboarding } from "@/api/hooks/useOnboarding";
import { Button } from "@/components/ui/Button";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";
import { TWIN_META } from "@/lib/twins";

const ORDER = ["best", "present", "shadow"];

/**
 * First appearance of the three real twins. We finalize via POST /onboarding/complete, then
 * reveal each twin one at a time. The mind map's identity answers seed each twin's opening line.
 */
export default function MindMapRevealPage() {
  const router = useRouter();
  const complete = useCompleteOnboarding();
  const [mindMap, setMindMap] = useState(null);
  const [revealed, setRevealed] = useState(0);

  const run = () => complete.mutate(undefined, { onSuccess: setMindMap });

  useEffect(() => {
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mindMap) return;
    if (revealed >= ORDER.length) return;
    const id = setTimeout(() => setRevealed((r) => r + 1), revealed === 0 ? 400 : 2000);
    return () => clearTimeout(id);
  }, [mindMap, revealed]);

  if (complete.isPending && !mindMap) {
    return <LoadingState mode="inner" label="Forming your twins" />;
  }
  if (complete.isError && !mindMap) {
    return <ErrorState error={complete.error} onRetry={run} />;
  }

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-10 text-center">
      <p className="font-display text-display-xl text-ink-soft">Your three twins.</p>

      <div className="flex flex-col gap-8">
        {ORDER.map((twin, i) => {
          const meta = TWIN_META[twin];
          const identityLine = mindMap?.identity?.[twin];
          return (
            <AnimatePresence key={twin}>
              {i < revealed && (
                <motion.div
                  initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col items-center gap-1"
                >
                  <OnboardingOrb twin={twin} height={170} weight={0.6} />
                  <p
                    className="font-mono text-caption uppercase tracking-[0.2em]"
                    style={{ color: meta.base }}
                  >
                    {meta.label}
                  </p>
                  {identityLine && (
                    <p className="mt-1 max-w-md font-display text-display leading-relaxed text-ink">
                      {identityLine}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          );
        })}
      </div>

      {revealed >= ORDER.length && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
          <Button variant="glow" size="xl" className="w-full max-w-sm" onClick={() => router.push("/")}>
            Enter
          </Button>
        </motion.div>
      )}
    </div>
  );
}
