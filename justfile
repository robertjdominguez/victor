# Victor — project tasks
#
# Run `just` to list available recipes.

# Run every test suite in the workspace.
test:
	bun test

# Start the notes server (ephemeral port, printed on boot).
serve:
	bun server/index.ts

# Format everything (code + prose) with Prettier, writing changes.
prettier:
	bunx --bun prettier --write .

# Check formatting without writing (CI-friendly).
prettier-check:
	bunx --bun prettier --check .
