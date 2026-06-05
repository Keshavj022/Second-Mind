import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** Inline error: show the backend `detail` verbatim + a Retry. */
export function ErrorState({ error, onRetry }) {
  const message =
    error instanceof ApiError
      ? error.message
      : error instanceof Error
        ? error.message
        : "Something went wrong.";
  return (
    <Card className="flex flex-col items-start gap-3 border-[var(--danger)]/40 p-5">
      <p className="text-body text-ink">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </Card>
  );
}
