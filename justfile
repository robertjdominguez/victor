# Victor — project tasks
#
# Run `just` to list available recipes.

# Run every test suite in the workspace. The ui is proven by its own
# end-to-end layer (`just e2e`, a real browser), and its playwright specs are
# not run under `bun test`.
test:
	bun test --path-ignore-patterns 'ui/**'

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

# Start the web ui's dev loop (Next.js dev mode, from the tree): edit under
# `ui/` and it hot-reloads. The port and the api face come from .env, the
# same choices `just dev` makes; if no server answers on DEV_PORT, the pages
# say so plainly.
ui:
	[ -f .env ] || cp .env.example .env
	set -a && . ./.env && set +a && cd ui && VICTOR_API="${VICTOR_API:-http://localhost:${DEV_PORT:-3000}}" bunx --bun next dev -p "${DEV_UI_PORT:-3001}"

# Bring up the dev environment and step into its loop: the in-side up and
# healthy (a container per service, a fixed port, scratch state), and the web
# ui running in dev mode — edit under `ui/` and the browser refreshes.
# Ctrl-C leaves the loop; the stack stays up for `requests/notes.http`.
# Stop it: `just dev-down`. Wipe its state: `just dev-clean`.
dev:
	[ -f .env ] || cp .env.example .env
	docker compose up -d --wait --build -- victor postgres
	@just trim
	@echo "victor: http://localhost:$(grep '^DEV_PORT=' .env | cut -d= -f2) — manual: requests/notes.http"
	@echo "ui:     http://localhost:$(grep '^DEV_UI_PORT=' .env | cut -d= -f2) — dev mode: edit ui/, it hot-reloads"
	@echo "loop:   Ctrl-C leaves the loop; the stack stays up. just dev-down stops it, just dev-clean wipes it"
	just ui
	@echo "ui loop ended; the stack is still up. just dev-down stops it, just dev-clean wipes it"

# Stop the dev environment (state is kept).
dev-down:
	docker compose down

# Stop the dev environment and wipe its state (the image is kept).
dev-clean:
	docker compose down -v

# Run the ui's end-to-end journeys against the dev environment, in a real
# browser. The recording lands under ui/test-results/ — that video is the
# After section of a PR that changes the ui (see AGENTS.md). Stop the dev
# loop first (`Ctrl-C` in `just dev`): the journeys drive the ui as it
# ships, on the same port the loop occupies.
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
