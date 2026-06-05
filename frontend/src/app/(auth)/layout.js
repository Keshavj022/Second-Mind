"use client";

import { usePathname } from "next/navigation";
import { Atmosphere } from "@/components/inner/Atmosphere";
import { AuthScene } from "@/components/auth/AuthScene";
import { LoadingState } from "@/components/shared/LoadingState";
import { useAuthStore } from "@/store/authStore";

/**
 * Public auth chrome (sign in / sign up). A cosmic split-screen: the twin constellation +
 * product thesis on the left (desktop), the form on the right. No AppShell, no onboarding
 * gate. A hydration loader prevents a flash of the form before localStorage is known; the
 * pages themselves own the "already signed in → leave" redirect so there's no layout race.
 */
export default function AuthLayout({ children }) {
  const pathname = usePathname();
  const hydrated = useAuthStore((s) => s.hydrated);
  const variant = pathname.includes("/signup") ? "signup" : "login";

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState mode="inner" label="Waking up" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <Atmosphere />
      <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1.05fr_minmax(0,520px)]">
        <AuthScene variant={variant} />
        <main className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
