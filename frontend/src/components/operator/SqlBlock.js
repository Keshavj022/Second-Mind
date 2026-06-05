"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { schemaColor } from "@/lib/schemaColor";

const SQL_KEYWORDS =
  /\b(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|CROSS|ON|AND|OR|NOT|AS|GROUP BY|ORDER BY|HAVING|LIMIT|UNION ALL|UNION|CAST|COALESCE|COUNT|SUM|MAX|MIN|AVG|ROUND|DISTINCT|EXTRACT|DATE_TRUNC|IN|LIKE|IS|NULL|CASE|WHEN|THEN|ELSE|END|DESC|ASC)\b/gi;

const SCHEMAS = [
  "github",
  "notion",
  "slack",
  "stripe",
  "spotify",
  "strava",
  "gmail",
  "google_calendar",
  "youtube",
  "reddit",
  "apple_health",
  "todoist",
  "cal",
  "hn",
  "beehiiv",
  "second_mind",
];

/** Schema-aware SQL viewer — lightweight token highlighter + copy-to-clipboard. */
export function SqlBlock({ sql }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="glass-pill relative !rounded-lg bg-void/40">
      <button
        onClick={copy}
        className="absolute right-2 top-2 z-10 rounded-md p-1.5 text-ink-faint hover:bg-surface-6 hover:text-ink"
        aria-label="Copy SQL"
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
      <pre className="overflow-x-auto p-4 font-mono text-mono leading-relaxed text-ink-soft">
        <code dangerouslySetInnerHTML={{ __html: highlight(sql) }} />
      </pre>
    </div>
  );
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlight(sql) {
  let html = escapeHtml(sql ?? "");
  html = html.replace(/(--[^\n]*)/g, '<span style="color:var(--ink-ghost)">$1</span>');
  html = html.replace(/('[^']*')/g, '<span style="color:var(--positive)">$1</span>');
  html = html.replace(
    SQL_KEYWORDS,
    (m) => `<span style="color:var(--link);font-weight:600">${m}</span>`,
  );
  for (const s of SCHEMAS) {
    const re = new RegExp(`\\b(${s})\\.(\\w+)`, "g");
    html = html.replace(
      re,
      `<span style="color:${schemaColor(s)};font-weight:600">$1</span>.<span style="color:var(--ink)">$2</span>`,
    );
  }
  return html;
}
