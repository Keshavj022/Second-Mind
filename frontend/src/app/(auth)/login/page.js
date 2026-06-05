"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AtSign, Lock, ArrowRight } from "lucide-react";
import { Field } from "@/components/auth/Field";
import { Button } from "@/components/ui/Button";
import { useAuthStore } from "@/store/authStore";
import { useRedirectIfAuthed } from "@/hooks/useAuthGuard";
import { hashPassword, isValidEmail, normalizeEmail, safeEqual } from "@/lib/auth";

const ACCENT = "var(--present)";

export default function LoginPage() {
  const router = useRouter();
  const getAccount = useAuthStore((s) => s.getAccount);
  const signIn = useAuthStore((s) => s.signIn);
  // Already signed in? Leave the public auth area.
  const { authed } = useRedirectIfAuthed("/");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const shake = useRef(0);
  const [shakeKey, setShakeKey] = useState(0);

  function fail(next) {
    setErrors(next);
    shake.current += 1;
    setShakeKey(shake.current);
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setErrors({});

    const next = {};
    if (!isValidEmail(email)) next.email = "Enter a valid email address.";
    if (!password) next.password = "Enter your password.";
    if (Object.keys(next).length) return fail(next);

    setSubmitting(true);
    try {
      const key = normalizeEmail(email);
      const acct = getAccount(key);
      if (!acct) {
        setSubmitting(false);
        return fail({ email: "No account found for this email." });
      }
      const hash = await hashPassword(password, acct.salt);
      if (!safeEqual(hash, acct.hash)) {
        setSubmitting(false);
        return fail({ password: "Incorrect password. Try again." });
      }
      signIn(key);
      router.replace("/");
    } catch {
      setSubmitting(false);
      fail({ password: "Something went wrong signing in. Try again." });
    }
  }

  // Mid-redirect for an already-signed-in visitor — render nothing to avoid a form flash.
  if (authed) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Mobile wordmark (the hero panel is desktop-only). */}
      <div className="mb-8 flex items-center gap-2.5 lg:hidden">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--best)", boxShadow: "0 0 12px var(--best)" }} />
        <span className="font-display text-body-lg text-ink">Second Mind</span>
      </div>

      <h1 className="font-display text-display-lg font-light tracking-[-0.02em] text-ink">Welcome back</h1>
      <p className="mt-2 text-body text-ink-soft">
        Sign in to rejoin your three twins where you left them.
      </p>

      <motion.form
        key={shakeKey}
        onSubmit={onSubmit}
        animate={shakeKey ? { x: [0, -9, 8, -6, 4, 0] } : {}}
        transition={{ duration: 0.42 }}
        className="mt-8 flex flex-col gap-4"
        noValidate
      >
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          icon={AtSign}
          accent={ACCENT}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          icon={Lock}
          accent={ACCENT}
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        <Button
          type="submit"
          variant="glow"
          size="lg"
          accent={ACCENT}
          disabled={submitting}
          className="mt-2 w-full"
        >
          {submitting ? "Signing in…" : "Sign in"}
          {!submitting && <ArrowRight size={17} />}
        </Button>
      </motion.form>

      <p className="mt-7 text-center text-body text-ink-soft">
        New here?{" "}
        <Link
          href="/signup"
          className="font-medium text-ink underline decoration-[color-mix(in_srgb,var(--present)_60%,transparent)] underline-offset-4 transition-colors hover:text-[var(--present)]"
        >
          Create your account
        </Link>
      </p>
    </motion.div>
  );
}
