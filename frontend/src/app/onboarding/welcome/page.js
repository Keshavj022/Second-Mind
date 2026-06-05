"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { OnboardingOrb } from "@/components/inner/OnboardingOrb";

export default function WelcomePage() {
  const router = useRouter();
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="container-portrait flex flex-col items-center gap-6 text-center md:max-w-xl"
    >
      {/* Hero orb with two faint blurred ghost orbs (gold + coral) behind it for depth. */}
      <div className="relative flex w-full justify-center">
        <span
          aria-hidden
          className="pointer-events-none absolute h-24 w-24 rounded-full"
          style={{
            top: "32%",
            left: "8%",
            opacity: 0.28,
            filter: "blur(14px)",
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.6), transparent 38%), radial-gradient(circle at 50% 55%, var(--best), var(--best-deep) 60%, transparent 92%)",
            boxShadow: "0 0 50px var(--best-glow)",
            animation: "orb-pulse 5s ease-in-out infinite",
          }}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute h-24 w-24 rounded-full"
          style={{
            top: "42%",
            right: "8%",
            opacity: 0.26,
            filter: "blur(14px)",
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.6), transparent 38%), radial-gradient(circle at 50% 55%, var(--shadow), var(--shadow-deep) 60%, transparent 92%)",
            boxShadow: "0 0 50px var(--shadow-glow)",
            animation: "orb-pulse 6.4s ease-in-out infinite",
            animationDelay: "-3s",
          }}
        />
        <OnboardingOrb twin="present" height={300} />
      </div>

      <h1 className="font-display text-display-lg font-medium leading-none text-ink">Second Mind</h1>
      <p className="max-w-2xl font-display text-display-xl leading-tight text-ink">
        Most apps watch what you do.{" "}
        <span className="text-ink-faint">This one watches who you&apos;re becoming.</span>
      </p>
      <p className="max-w-xl text-body-lg leading-relaxed text-ink-soft">
        We&apos;ll build three living models of you — your Best, Present, and Shadow selves — from what
        you write and what you actually do. First, a few questions to seed your mind map.
      </p>
      <Button
        variant="glow"
        size="xl"
        accent="var(--present)"
        className="mt-2 w-full max-w-sm"
        onClick={() => router.push("/onboarding/about")}
      >
        Begin →
      </Button>
    </motion.div>
  );
}
