import { cn } from "@/lib/cn";
import { schemaColor } from "@/lib/schemaColor";

export function Pill({ className, ...props }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-mist px-2 py-0.5",
        "text-caption text-ink-soft",
        className,
      )}
      {...props}
    />
  );
}

/** A Coral schema pill, colored per schema. */
export function SchemaBadge({ schema, className }) {
  const color = schemaColor(schema);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-caption",
        className,
      )}
      style={{ borderColor: `color-mix(in srgb, ${color} 40%, transparent)`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden />
      {schema}
    </span>
  );
}
