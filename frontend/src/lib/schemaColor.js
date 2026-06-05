/** Per-Coral-schema accent color. Falls back to a neutral. */
const KNOWN = new Set([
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
]);

export function schemaColor(schema) {
  const key = String(schema).toLowerCase().replace(/[^a-z0-9_]/g, "_");
  return KNOWN.has(key) ? `var(--schema-${key})` : "var(--schema-default)";
}
