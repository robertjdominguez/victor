import {
  NetworkError,
  NotesApiError,
  type ApiIssue,
} from "@/lib/notes-api";

/**
 * A failure, in the voice the UI speaks. The API's error contract is
 * machine-shaped ({ code, message, issues }); this is the human shape
 * we put in a toast — the first issue wins for field-level failures.
 */
export function describeError(err: unknown): string {
  if (err instanceof NetworkError) return err.message;
  if (err instanceof NotesApiError) {
    const issue: ApiIssue | undefined = err.body.error.issues[0];
    const field = issue?.path.filter(Boolean).join(".") ?? "";
    const label = field ? `${field} — ` : "";
    return `${label}${issue?.message ?? err.body.error.message}`.trim();
  }
  if (err && typeof err === "object" && "message" in err)
    return String((err as { message: unknown }).message);
  return String(err);
}
