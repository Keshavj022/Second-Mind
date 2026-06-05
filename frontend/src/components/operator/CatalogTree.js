"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { SchemaBadge } from "@/components/ui/Pill";

/** schemas → tables explorer with a filter. */
export function CatalogTree({ catalog, filter }) {
  const schemas = useMemo(() => {
    const out = [];
    const raw = catalog?.schemas ?? {};
    for (const [schema, entry] of Object.entries(raw)) {
      const tables = entry?.tables ?? [];
      const f = (filter ?? "").trim().toLowerCase();
      if (
        f &&
        !schema.toLowerCase().includes(f) &&
        !tables.some((t) => (t.name ?? "").toLowerCase().includes(f))
      ) {
        continue;
      }
      out.push({ schema, tables });
    }
    return out.sort((a, b) => a.schema.localeCompare(b.schema));
  }, [catalog, filter]);

  if (schemas.length === 0) {
    return <p className="text-caption text-ink-faint">No schemas match.</p>;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {schemas.map(({ schema, tables }) => (
        <SchemaNode key={schema} schema={schema} tables={tables} />
      ))}
    </div>
  );
}

function SchemaNode({ schema, tables }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-mist">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3 py-2 hover:bg-veil/50"
      >
        <span className="flex items-center gap-2">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <SchemaBadge schema={schema} />
        </span>
        <span className="text-caption text-ink-faint tabular">{tables.length} tables</span>
      </button>
      {open && (
        <ul className="border-t border-mist px-3 py-2">
          {tables.map((t) => (
            <li key={t.name} className="flex items-baseline gap-2 py-0.5">
              <span className="font-mono text-caption text-ink-soft">{t.name}</span>
              {t.description && (
                <span className="truncate text-caption text-ink-ghost">{t.description}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
