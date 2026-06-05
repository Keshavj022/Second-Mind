"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Settings as SettingsIcon } from "lucide-react";
import { useAuthStore, useCurrentAccount } from "@/store/authStore";
import { initialsOf } from "@/lib/auth";

/**
 * The signed-in account control in the nav: a gradient initials avatar that opens a glass
 * dropdown with the account identity, a link to settings (profile, mind map, preferences),
 * and sign-out. Closes on outside-click or Escape.
 */
export function AccountMenu() {
  const router = useRouter();
  const account = useCurrentAccount();
  const signOut = useAuthStore((s) => s.signOut);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKey(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!account) return null;
  const initials = initialsOf(account.name, account.email);

  function handleSignOut() {
    setOpen(false);
    signOut();
    router.replace("/login");
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-8 w-8 items-center justify-center rounded-full font-mono text-[11px] font-medium text-void transition-transform hover:scale-105"
        style={{
          background: "linear-gradient(135deg, var(--best) 0%, var(--present) 70%, var(--shadow) 130%)",
          boxShadow: "0 0 14px -4px var(--present), inset 0 1px 0 rgba(255,255,255,0.4)",
        }}
      >
        {initials}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="glass absolute right-0 top-11 z-50 w-60 overflow-hidden p-1.5"
          >
            <div className="flex items-center gap-3 px-2.5 py-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium text-void"
                style={{ background: "linear-gradient(135deg, var(--best), var(--present) 70%, var(--shadow) 130%)" }}
              >
                {initials}
              </span>
              <div className="min-w-0">
                <div className="truncate font-display text-body text-ink">{account.name}</div>
                <div className="truncate font-mono text-[11px] text-ink-faint">{account.email}</div>
              </div>
            </div>

            <div className="my-1 h-px bg-mist" />

            <MenuItem
              icon={SettingsIcon}
              label="Settings & profile"
              onClick={() => {
                setOpen(false);
                router.push("/settings");
              }}
            />

            <div className="my-1 h-px bg-mist" />

            <MenuItem icon={LogOut} label="Sign out" danger onClick={handleSignOut} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className={
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-body transition-colors " +
        (danger
          ? "text-[var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_12%,transparent)]"
          : "text-ink-soft hover:bg-veil hover:text-ink")
      }
    >
      <Icon size={15} strokeWidth={1.7} />
      {label}
    </button>
  );
}
