# Victor — project tasks
#
# Run `just` to list available recipes.

# Format everything (code + prose) with Prettier, writing changes.
prettier:
	bunx --bun prettier --write .

# Check formatting without writing (CI-friendly).
prettier-check:
	bunx --bun prettier --check .
