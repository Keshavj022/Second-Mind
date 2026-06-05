"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ModeAwareNav } from "./ModeAwareNav";
import { OfflineBanner } from "./OfflineBanner";
import { TransparencyDrawer } from "./TransparencyDrawer";
import { LoadingState } from "./LoadingState";
import { Atmosphere } from "@/components/inner/Atmosphere";
import { useMindMap } from "@/api/hooks/useOnboarding";
import { useUiStore } from "@/store/uiStore";
import { useAuthGuard } from "@/hooks/useAuthGuard";

const OPERATOR_PREFIXES = ["/sources", "/synthesis", "/inspector", "/settings"];

/**
 * Top-level chrome: mode-aware nav, offline banner, the global transparency drawer, and an
 * animated content area. Also the onboarding gate — first run (no mind map) redirects to
 * /onboarding/welcome.
 */
export function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const setMode = useUiStore((s) => s.setMode);
  const { ready: authReady, authed } = useAuthGuard();
  // NOTE: keep this observer's options IDENTICAL to the Settings page's useMindMap() call.
  // A divergent `enabled` between two observers of the same key thrashes into a refetch loop.
  // The auth guard (not this query) is what protects the route; firing it pre-auth is harmless.
  const { data: mindMap, isPending, isError } = useMindMap();

  const isOperator = OPERATOR_PREFIXES.some((p) => pathname.startsWith(p));

  useEffect(() => {
    setMode(isOperator ? "analyst" : "twin");
  }, [isOperator, setMode]);

  const needsOnboarding = authed && !isPending && !isError && !mindMap;
  useEffect(() => {
    if (needsOnboarding) router.replace("/onboarding/welcome");
  }, [needsOnboarding, router]);

  // Auth comes first: until the persisted session has hydrated (and the visitor is signed
  // in) show a neutral loader — useAuthGuard redirects signed-out visitors to /login.
  if (!authReady || !authed) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState mode="inner" label={authReady ? "Taking you to sign in" : "Waking up"} />
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState mode="inner" label="Waking up" />
      </div>
    );
  }
  if (needsOnboarding) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState mode="inner" label="Taking you to onboarding" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {!isOperator && <Atmosphere />}
      <OfflineBanner />
      <ModeAwareNav />
      <main className={isOperator ? "operator-grid flex-1" : "flex-1"}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: isOperator ? 0 : 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: isOperator ? 0.18 : 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="h-full"
        >
          {children}
        </motion.div>
      </main>
      <TransparencyDrawer />
    </div>
  );
}
