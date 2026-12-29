/**
 * Port resolution: an explicit option is a programming choice and always
 * wins; otherwise PORT from the environment is a deployment choice
 * (containers, CI); neither = an ephemeral port, the safe default for
 * tests and tools. A PORT that cannot be a port is a startup error, not
 * a silent fallback — a bad deployment choice must fail loudly.
 */
export function resolvePort(explicit?: number): number {
  if (explicit !== undefined) return explicit;
  const raw = process.env.PORT;
  if (raw === undefined || raw === "") return 0;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 0 and 65535, got "${raw}"`,
    );
  }
  return port;
}
