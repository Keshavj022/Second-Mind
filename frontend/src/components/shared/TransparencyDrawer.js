"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useTransparencyStore } from "@/store/transparencyStore";
import { SchemaBadge } from "@/components/ui/Pill";
import { SqlBlock } from "@/components/operator/SqlBlock";
import { DataTable } from "@/components/operator/DataTable";
import { durationMs } from "@/lib/format";
import { drawerSpring } from "@/lib/motion";

/**
 * The global transparency drawer. A right-side sheet, available everywhere, that reveals
 * the SQL behind whatever is on screen — Operator chrome layered over the Inner page (the
 * backdrop blur lets the orbs keep breathing behind it). Opens via `?`, the chrome icon,
 * or `useTransparencyStore().show(...)`.
 */
export function TransparencyDrawer() {
  const open = useTransparencyStore((s) => s.open);
  const payload = useTransparencyStore((s) => s.payload);
  const close = useTransparencyStore((s) => s.close);
  const show = useTransparencyStore((s) => s.show);
  const closeButtonRef = useRef(null);

  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open]);

  useEffect(() => {
    function onKey(e) {
      const target = e.target;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "?" && !typing) {
        e.preventDefault();
        if (open) close();
        else show(payload ?? { title: "Transparency", explanation: "No query inspected yet." });
      }
      if (e.key === "Escape" && open) close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, payload, close, show]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button
            className="absolute inset-0 bg-void/40 backdrop-blur-sm"
            aria-label="Close transparency drawer"
            onClick={close}
          />
          <motion.aside
            className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-mist bg-deep/95"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={drawerSpring}
            role="dialog"
            aria-label="Transparency: the SQL behind this view"
          >
            <header className="sticky top-0 z-10 flex items-center justify-between border-b border-mist bg-deep/95 px-5 py-4">
              <div>
                <p className="text-caption uppercase tracking-wider text-ink-faint">
                  Behind the scenes
                </p>
                <h2 className="text-heading text-ink">{payload?.title ?? "Transparency"}</h2>
              </div>
              <button
                ref={closeButtonRef}
                onClick={close}
                className="rounded-lg p-1.5 text-ink-faint hover:bg-veil hover:text-ink"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            <div className="flex flex-col gap-5 p-5">
              {payload?.explanation && (
                <p className="text-body text-ink-soft">{payload.explanation}</p>
              )}

              {payload?.sources?.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {payload.sources.map((s) => (
                    <SchemaBadge key={s} schema={s} />
                  ))}
                </div>
              )}

              {payload?.sql ? (
                <SqlBlock sql={payload.sql} />
              ) : (
                <p className="text-body text-ink-faint">
                  No SQL is associated with this view yet. Trigger a synthesis or open a twin to
                  see the cross-source query that produced it.
                </p>
              )}

              {(payload?.rowCount !== undefined || payload?.durationMs !== undefined) && (
                <div className="flex gap-6 text-caption text-ink-faint">
                  {payload?.rowCount !== undefined && (
                    <span>
                      <span className="text-ink-soft tabular">{payload.rowCount}</span> rows
                    </span>
                  )}
                  {payload?.durationMs !== undefined && (
                    <span>
                      <span className="text-ink-soft tabular">{durationMs(payload.durationMs)}</span>{" "}
                      latency
                    </span>
                  )}
                  {payload?.twin && <span>twin: {payload.twin}</span>}
                </div>
              )}

              {payload?.rows?.length > 0 && (
                <div>
                  <p className="mb-2 text-caption uppercase tracking-wider text-ink-faint">
                    Evidence rows
                  </p>
                  <div className="overflow-x-auto">
                    <DataTable rows={payload.rows} />
                  </div>
                </div>
              )}

              {payload?.citations?.length > 0 && (
                <div>
                  <p className="mb-2 text-caption uppercase tracking-wider text-ink-faint">
                    Citations
                  </p>
                  <ul className="space-y-1.5">
                    {payload.citations.map((c, i) => (
                      <li key={i} className="flex items-center gap-2 text-caption text-ink-soft">
                        {c.source && <SchemaBadge schema={c.source} />}
                        <span>{c.summary ?? c.row_id}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
