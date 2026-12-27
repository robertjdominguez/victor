---
name: trust-the-disk
description:
  Re-read files after any gap or compaction before editing them, match oldText
  to the file's exact bytes, and verify a tool's claimed capability against its
  version and help rather than memory. Use before editing a file written earlier
  in a session, before a batched edit, and before claiming any tool cannot do
  something.
---

# Trust the disk

## The rule

If any time passed between the last look at a file and the next edit — a
compaction, a long stretch of conversation, a context reset — **read it again
first**. "I wrote this earlier in the session" is not evidence of what is on
disk.

## Why

The worst moment of this house's history: after a compaction, the agent
"remembered" a `var()`-based stylesheet and a button-scrim that were not on
disk, and was a rewrite from memory away from wrecking working code. The re-read
caught it. Confidence is not a source of truth; the file is.

## Editing discipline

- Match `oldText` to the file's actual bytes. Rendered output and memory both
  lie about indentation and line wrapping; `sed -n` and `cat -A` are the honest
  mirror (one edit in this house failed exactly once, for exactly this).
- Edit calls are atomic: a single mismatch aborts every edit in the batch. Read
  first, then batch.
- Tooling claims are memory too. `gh pr edit --attach` was declared "impossible"
  from recollection, then found to exist after a `--version` and `--help` check.
  Verify tools against themselves, never against memory of them.

## Trace

PR #13 session (2026-12-27): a hallucinated stylesheet stopped by a re-read; one
exact-match miss recovered with `cat -A`; two claims about `gh` reversed by a
version check.
