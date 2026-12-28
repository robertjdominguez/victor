# Victor — project tasks
#
# Run `just` to list available recipes.

# Run every test suite in the workspace.
test:
	bun test

# Start the notes server (ephemeral port, printed on boot).
serve:
	bun server/index.ts

# Start the MCP face (stdio) — for an agent's client.
mcp:
	bun server/mcp.ts

# Format everything (code + prose) with Prettier, writing changes.
prettier:
	bunx --bun prettier --write .

# Check formatting without writing (CI-friendly).
prettier-check:
	bunx --bun prettier --check .

# Start the web ui (Next.js, dev mode) from the tree, the way the compose
# lane does it against the image: the port and the api face come from .env,
# and its dev origins (a tailnet serve's hostname, declared in .env) are
# the dev server's only local choice.
ui:
	[ -f .env ] || cp .env.example .env
	set -a && . ./.env && set +a && cd ui && VICTOR_API="${VICTOR_API:-http://localhost:${DEV_PORT:-3000}}" bunx --bun next dev -p "${DEV_UI_PORT:-3001}"

# Bring up the dev environment: build the image, start compose, wait
# until it is healthy, and print everything a human needs.
dev:
	[ -f .env ] || cp .env.example .env
	docker compose up -d --wait --build
	@just trim
	@echo "victor: http://localhost:$(grep '^DEV_PORT=' .env | cut -d= -f2)"
	@echo "ui: http://localhost:$(grep '^DEV_UI_PORT=' .env | cut -d= -f2)"
	@echo "manual: requests/notes.http — stop: just dev-down, wipe: just dev-clean"

# Stop the dev environment (state is kept).
dev-down:
	docker compose down

# Stop the dev environment and wipe its state (the image is kept).
dev-clean:
	docker compose down -v

# Run the ui's end-to-end journeys against the dev environment, in a real
# browser. The recording lands under ui/test-results/ — that video is the
# After section of a PR that changes the ui (see AGENTS.md).
e2e:
	[ -f .env ] || cp .env.example .env
	docker compose up -d --wait --build
	@just trim
	export E2E_UI_URL=http://localhost:$(grep '^DEV_UI_PORT=' .env | cut -d= -f2)
	export E2E_API_URL=http://localhost:$(grep '^DEV_PORT=' .env | cut -d= -f2)
	cd ui && bunx --bun playwright test

# Keep rebuilds from piling up on disk. Every `--build` leaves the image it
# replaced dangling and adds to the builder's cache, and neither is ever
# reclaimed on its own. Drop this project's dangling images and hold the build
# cache to a ceiling, so a run of rebuilds costs a bounded amount of disk.
[private]
trim:
	docker image prune -f --filter label=com.docker.compose.project=victor > /dev/null
	docker builder prune -f --max-used-space 10GB > /dev/null

# Bring the scratch Postgres up (dev environment and test suite share it;
# state stays in the victor-pg volume until dev-clean wipes it).
db-up:
	docker compose up -d --wait postgres
	@echo "scratch postgres: up at localhost:${DEV_DB_PORT:-35432}"

# Run the suite against the scratch Postgres: the postgres suite runs,
# not skips — every adapter proves the same contract at once.
db-test: db-up
	NOTES_DATABASE_URL="postgres://victor:victor@localhost:${DEV_DB_PORT:-35432}/victor" bun test
