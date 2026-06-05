"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

/**
 * Protect a route: once the persisted auth store has hydrated, send signed-out visitors to
 * /login. Returns `{ ready, authed }` — callers render a neutral loader until `ready` so the
 * UI never flashes protected content (or a wrong redirect) before localStorage is known.
 */
export function useAuthGuard() {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const currentEmail = useAuthStore((s) => s.currentEmail);
  const authed = Boolean(currentEmail);

  useEffect(() => {
    if (hydrated && !authed) router.replace("/login");
  }, [hydrated, authed, router]);

  return { ready: hydrated, authed };
}

/**
 * Inverse guard for the public auth screens: once hydrated, bounce already-signed-in users
 * to `to` (home by default) so /login and /signup aren't reachable while authenticated.
 */
export function useRedirectIfAuthed(to = "/") {
  const router = useRouter();
  const hydrated = useAuthStore((s) => s.hydrated);
  const currentEmail = useAuthStore((s) => s.currentEmail);

  useEffect(() => {
    if (hydrated && currentEmail) router.replace(to);
  }, [hydrated, currentEmail, router, to]);

  return { ready: hydrated, authed: Boolean(currentEmail) };
}
