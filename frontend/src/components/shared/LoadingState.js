import { cn } from "@/lib/cn";

/** Inner mode: a single slow-breathing dot. Operator mode: skeleton rows. */
export function LoadingState({ mode = "inner", label }) {
  if (mode === "operator") {
    return (
      <div className="space-y-3" aria-busy="true" aria-label={label ?? "Loading"}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded-lg border border-mist bg-veil/50"
            style={{ animationDelay: `${i * 80}ms` }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="flex min-h-40 items-center justify-center" aria-busy="true" aria-label={label ?? "Loading"}>
      <span
        className={cn("h-3 w-3 rounded-full bg-ink-soft")}
        style={{ animation: "breathe 2.4s ease-in-out infinite" }}
      />
    </div>
  );
}
