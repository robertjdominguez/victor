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
    # `just` runs recipes in `sh`, not bash — `wait %n` (a job
    # specifier) is not portable. $! is the most-recent background
    # PID and *is* portable: capture it at spawn time, then wait on
    # the PIDs. SIGINT from Ctrl-C still kills the whole process
    # group, and the foreground `wait` returns.
    (NOTES_STORE=memory \
    NOTES_CORS_ORIGIN="http://localhost:${DEV_UI_PORT:-3001}" \
    PORT="${DEV_PORT:-3000}" bun --watch server/index.ts) 2>&1 | sed 's/^/[api] /' & API=$!
    (cd web && PORT="${DEV_UI_PORT:-3001}" bun dev) 2>&1 | sed 's/^/[web] /' & WEB=$!
    wait $API $WEB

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
