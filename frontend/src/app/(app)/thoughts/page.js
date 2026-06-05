"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useThoughts } from "@/api/hooks/useThoughts";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { relativeTime } from "@/lib/format";
import { CaptureFlow } from "./_capture/CaptureFlow";

export default function ThoughtsPage() {
  const { data, isPending, isError, error, refetch } = useThoughts({ limit: 100 });
  const [showPast, setShowPast] = useState(false);

  const thoughts = data ?? [];

  return (
    // Faithful portrait column on mobile; widens to a calm reading width on desktop.
    <div className="container-portrait flex flex-col gap-8 py-8 md:max-w-2xl">
      <header className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-display-lg tracking-tight text-ink">Capture</h1>
        <p className="font-body text-body text-ink-faint">
          A single thought passes through the three of you.
        </p>
      </header>

      <CaptureFlow onCaptured={() => refetch()} />

      {/* Past thoughts — collapsible, preserves access + keeps /thoughts/[id] reachable. */}
      <section className="flex flex-col gap-3">
        <button
          onClick={() => setShowPast((v) => !v)}
          className="flex items-center justify-center gap-2 font-mono text-caption uppercase tracking-[0.18em] text-ink-faint transition-colors hover:text-ink-soft"
          aria-expanded={showPast}
        >
          past thoughts{thoughts.length ? ` · ${thoughts.length}` : ""}
          <ChevronDown
            size={13}
            strokeWidth={1.6}
            className={showPast ? "rotate-180 transition-transform" : "transition-transform"}
          />
        </button>

        {showPast && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
            className="overflow-hidden"
          >
            {isPending ? (
              <LoadingState mode="inner" />
            ) : isError ? (
              <ErrorState error={error} onRetry={() => refetch()} />
            ) : thoughts.length === 0 ? (
              <EmptyState mode="inner" title="nothing here yet" />
            ) : (
              <ul className="flex flex-col gap-2.5">
                {thoughts.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/thoughts/${t.id}`}
                      className="glass-pill block px-4 py-3 transition-colors hover:border-haze"
                    >
                      <p className="line-clamp-2 font-display text-body leading-relaxed text-ink-soft">
                        {t.content}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 font-mono text-caption text-ink-faint">
                        <span>{relativeTime(t.created_at)}</span>
                        {t.witness_only && <span className="text-ink-ghost">· witnessed</span>}
                        {t.mood_tag && <span>· {t.mood_tag}</span>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </section>
    </div>
  );
}
