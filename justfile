set dotenv-load

# Run the server, restarting on changes
dev:
    NOTES_CORS_ORIGIN="http://localhost:${DEV_UI_PORT:-3001}" \
    PORT="${DEV_PORT:-3000}" bun --watch server/index.ts

# Run the web ui, on its own port, restarting on changes
web-dev:
    cd web && bun dev

# Run both the server and the ui together
dev-all:
    # `just` runs recipes in `sh`, not bash. `sh` does not set `$!`
    # under `set -u`, and it has no `wait %n` job-specifier — the only
    # portable wait is the bare `wait`, which waits for all
    # background children. Ctrl-C kills the whole process group and
    # the foreground `wait` returns.
    (NOTES_STORE=memory \
    NOTES_CORS_ORIGIN="http://localhost:${DEV_UI_PORT:-3001}" \
    PORT="${DEV_PORT:-3000}" bun --watch server/index.ts) 2>&1 | sed 's/^/[api] /' &
    (cd web && PORT="${DEV_UI_PORT:-3001}" bun dev) 2>&1 | sed 's/^/[web] /' &
    wait

# Run the tests
test:
    bun test

# Run the web ui's build
test-web:
    cd web && bun build

# Run the tests, including Postgres (needs Docker)
db-test:
    docker compose up -d --wait postgres
    NOTES_DATABASE_URL="postgres://victor:victor@localhost:${DEV_DB_PORT:-35432}/victor" bun test

# Run the MCP server over stdio
mcp:
    bun server/mcp.ts

# Format everything
prettier:
    bunx --bun prettier --write .

# Check formatting
prettier-check:
    bunx --bun prettier --check .
