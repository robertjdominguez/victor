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

# Bring up the dev environment: build the image, start compose, wait
# until it is healthy, and print everything a human needs.
dev:
	[ -f .env ] || cp .env.example .env
	docker compose up -d --wait --build
	@echo "victor: http://localhost:$(grep '^DEV_PORT=' .env | cut -d= -f2)"
	@echo "manual: requests/notes.http — stop: just dev-down, wipe: just dev-clean"

# Stop the dev environment (state is kept).
dev-down:
	docker compose down

# Stop the dev environment and wipe its state (the image is kept).
dev-clean:
	docker compose down -v
