/**
 * The CORS origin(s) may cross from the browser: a comma-separated
 * list (the env contract is one line, so it is a string) and an
 * explicit value when composed. The wildcard "*" is a supported
 * value for a public API; the default (no origin) lets no browser through.
 */
export function resolveCorsOrigin(
  explicit?: string | string[],
): string | string[] | undefined {
  if (explicit !== undefined) return explicit;
  const raw = process.env.NOTES_CORS_ORIGIN;
  if (raw === undefined || raw === "") return undefined;
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
