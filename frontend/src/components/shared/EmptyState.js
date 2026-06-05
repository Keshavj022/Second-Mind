import { Card } from "@/components/ui/Card";

export function EmptyState({ mode = "operator", title, description, action }) {
  if (mode === "inner") {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center">
        <p className="font-display text-display text-ink-soft">{title}</p>
        {description && <p className="text-body text-ink-faint">{description}</p>}
        {action}
      </div>
    );
  }
  return (
    <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
      <p className="text-heading text-ink">{title}</p>
      {description && <p className="max-w-md text-body text-ink-faint">{description}</p>}
      {action}
    </Card>
  );
}
