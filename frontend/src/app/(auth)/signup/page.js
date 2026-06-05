"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AtSign, Lock, User, ArrowRight, Check } from "lucide-react";
import { Field } from "@/components/auth/Field";
import { Button } from "@/components/ui/Button";
import { useAuthStore } from "@/store/authStore";
import { useOnboardingStore } from "@/store/onboardingStore";
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  passwordStrength,
  randomSalt,
} from "@/lib/auth";

const ACCENT = "var(--best)";
const METER_COLORS = ["var(--ink-ghost)", "var(--danger)", "var(--warning)", "var(--present)", "var(--positive)"];

function StrengthMeter({ password }) {
  const { score, label } = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className="h-[3px] flex-1 rounded-full transition-all duration-300"
            style={{ background: i < score ? METER_COLORS[score] : "var(--mist)" }}
          />
        ))}
      </div>
      <span className="font-mono text-[10px] uppercase tracking-[0.16em]" style={{ color: METER_COLORS[score] }}>
        {label}
      </span>
    </div>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const getAccount = useAuthStore((s) => s.getAccount);
  const registerAccount = useAuthStore((s) => s.registerAccount);
  const hydrated = useAuthStore((s) => s.hydrated);
  const currentEmail = useAuthStore((s) => s.currentEmail);
  const setDemographic = useOnboardingStore((s) => s.setDemographic);

  // Already signed in (and not mid-registration)? Leave the public auth area. The ref keeps
  // this from racing the post-registration hop to onboarding.
  const navigatingRef = useRef(false);
  useEffect(() => {
    if (hydrated && currentEmail && !navigatingRef.current) router.replace("/");
  }, [hydrated, currentEmail, router]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const shake = useRef(0);
  const [shakeKey, setShakeKey] = useState(0);

  const matches = useMemo(() => confirm.length > 0 && confirm === password, [confirm, password]);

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
    if (!name.trim()) next.name = "What should your twins call you?";
    if (!isValidEmail(email)) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    if (confirm !== password) next.confirm = "Passwords don't match.";
    if (Object.keys(next).length) return fail(next);

    const key = normalizeEmail(email);
    if (getAccount(key)) return fail({ email: "An account with this email already exists." });

    setSubmitting(true);
    try {
      const salt = randomSalt();
      const hash = await hashPassword(password, salt);
      // Claim the post-registration navigation before currentEmail flips, so the
      // already-signed-in mount guard above stands down and onboarding wins.
      navigatingRef.current = true;
      const res = registerAccount({ name: name.trim(), email: email.trim(), emailKey: key, salt, hash });
      if (!res.ok) {
        navigatingRef.current = false;
        setSubmitting(false);
        return fail({ email: res.error });
      }
      // Hand the name to onboarding so the first wizard step is already partly filled.
      setDemographic("name", name.trim());
      router.replace("/onboarding/welcome");
    } catch {
      setSubmitting(false);
      fail({ password: "Something went wrong creating your account. Try again." });
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="mb-8 flex items-center gap-2.5 lg:hidden">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: "var(--best)", boxShadow: "0 0 12px var(--best)" }} />
        <span className="font-display text-body-lg text-ink">Second Mind</span>
      </div>

      <h1 className="font-display text-display-lg font-light tracking-[-0.02em] text-ink">Create your account</h1>
      <p className="mt-2 text-body text-ink-soft">
        A minute to set up. Then we&apos;ll seed your mind map.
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
          id="name"
          label="Name"
          autoComplete="name"
          icon={User}
          accent={ACCENT}
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
        />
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
        <div className="flex flex-col gap-2">
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            icon={Lock}
            accent={ACCENT}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          <StrengthMeter password={password} />
        </div>
        <Field
          id="confirm"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          icon={matches ? Check : Lock}
          accent={matches ? "var(--positive)" : ACCENT}
          placeholder="Re-enter your password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
          hint={matches ? "Passwords match" : undefined}
        />

        <Button
          type="submit"
          variant="glow"
          size="lg"
          accent={ACCENT}
          disabled={submitting}
          className="mt-2 w-full"
        >
          {submitting ? "Creating account…" : "Create account"}
          {!submitting && <ArrowRight size={17} />}
        </Button>
      </motion.form>

      <p className="mt-7 text-center text-body text-ink-soft">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-ink underline decoration-[color-mix(in_srgb,var(--best)_60%,transparent)] underline-offset-4 transition-colors hover:text-[var(--best)]"
        >
          Sign in
        </Link>
      </p>
    </motion.div>
  );
}
