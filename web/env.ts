/**
 * Read a comma-separated list env var into a string[]. Empty/undefined → [].
 * Trim whitespace; drop empty entries.
 */
export function parseEnvOrEmpty(name: string): string[] {
  const raw = process.env[name];
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
