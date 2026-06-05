"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useCreateThought } from "@/api/hooks/useThoughts";

/**
 * The writing-first capture surface. Enter (without Shift) submits. If the backend marks
 * the thought witness_only, we fade in a single "registered" line and show NO twin
 * responses — the "stays silent" principle.
 */
export function ThoughtComposer({ onResult }) {
  const [content, setContent] = useState("");
  const [ack, setAck] = useState(null);
  const create = useCreateThought();

  function submit() {
    const text = content.trim();
    if (!text || create.isPending) return;
    create.mutate(text, {
      onSuccess: (result) => {
        setContent("");
        onResult?.(result);
        if (result.witness_only) {
          setAck(result.acknowledgement ?? "registered");
          setTimeout(() => setAck(null), 3200);
        }
      },
    });
  }

  return (
    <div className="relative">
      <AnimatePresence>
        {ack && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="absolute -top-7 left-0 font-display text-body text-ink-faint"
          >
            {ack}
          </motion.p>
        )}
      </AnimatePresence>
      <div
        className="flex items-end gap-3 rounded-2xl border border-haze bg-veil/90 p-4 backdrop-blur-md transition-all duration-300 focus-within:border-best"
        style={{
          boxShadow:
            "0 0 0 1px rgba(255,255,255,0.05), 0 14px 48px -16px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.05)",
        }}
      >
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder="What's on your mind?"
          aria-label="Capture a thought"
          className="max-h-40 min-h-[2.5rem] flex-1 resize-none bg-transparent font-display text-body-lg text-ink outline-none placeholder:text-ink-faint"
        />
        <button
          onClick={submit}
          disabled={!content.trim() || create.isPending}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-body font-medium text-void transition-all disabled:opacity-30"
          style={{
            background: content.trim() ? "var(--best)" : "var(--haze)",
            boxShadow: content.trim() ? "0 0 18px -4px var(--best)" : "none",
          }}
          aria-label="Submit thought"
        >
          {create.isPending ? "…" : "↵"}
        </button>
      </div>
      {create.isError && (
        <p className="mt-2 text-caption text-[var(--danger)]">{create.error?.message}</p>
      )}
    </div>
  );
}
