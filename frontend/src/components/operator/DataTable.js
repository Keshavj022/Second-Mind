import { cn } from "@/lib/cn";

/** Generic row/column renderer for arbitrary result rows. */
export function DataTable({ rows, maxRows = 50, className }) {
  if (!rows?.length) {
    return <p className="text-caption text-ink-faint">No rows.</p>;
  }
  const columns = Array.from(
    rows.reduce((set, r) => {
      Object.keys(r).forEach((k) => set.add(k));
      return set;
    }, new Set()),
  );
  const shown = rows.slice(0, maxRows);

  return (
    <div className={cn("overflow-x-auto rounded-lg border border-mist", className)}>
      <table className="w-full border-collapse text-caption">
        <thead>
          <tr className="border-b border-mist bg-veil/50">
            {columns.map((c) => (
              <th key={c} className="px-3 py-2 text-left font-mono font-medium text-ink-faint">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, i) => (
            <tr key={i} className="border-b border-mist/50 last:border-0">
              {columns.map((c) => (
                <td key={c} className="px-3 py-2 align-top font-mono text-ink-soft tabular">
                  {formatCell(row[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > maxRows && (
        <p className="px-3 py-2 text-caption text-ink-faint">
          Showing {maxRows} of {rows.length} rows.
        </p>
      )}
    </div>
  );
}

function formatCell(value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
