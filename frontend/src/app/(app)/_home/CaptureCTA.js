"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";
import { ThoughtComposer } from "@/components/inner/ThoughtComposer";

/**
 * The primary "Capture a thought" CTA. Tapping it reveals the shared
 * ThoughtComposer inline (which keeps the witness-only "stays silent" path).
 * The gradient + breathing halo match the Dashboard mockup's .cta.
 */
export function CaptureCTA() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <AnimatePresence mode="wait" initial={false}>
        {open ? (
          <motion.div
            key="composer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
          >
            <ThoughtComposer onResult={() => setOpen(false)} />
          </motion.div>
        ) : (
          <motion.button
            key="cta"
            type="button"
            onClick={() => setOpen(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="relative flex h-14 w-full items-center justify-center gap-2.5 overflow-hidden rounded-[18px] font-display text-[15px] font-medium tracking-[0.005em] text-[#06121b] transition-transform active:translate-y-px"
            style={{
              background:
                "radial-gradient(120% 200% at 50% 0%, #b8e0e8 0%, #7fb9d4 35%, #5a96b3 100%)",
              boxShadow:
                "inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -8px 16px rgba(255,255,255,0.18), inset 0 -1px 0 rgba(0,0,0,0.2), 0 0 24px rgba(127,185,212,0.4), 0 0 60px rgba(127,185,212,0.25)",
            }}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -z-10 rounded-[18px] motion-safe:animate-[cta-breathe_3.4s_ease-in-out_infinite]"
              style={{
                inset: -8,
                background:
                  "radial-gradient(closest-side, rgba(127,185,212,0.45), transparent 70%)",
              }}
            />
            <Plus size={16} strokeWidth={1.6} />
            Capture a thought
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
