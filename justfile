set dotenv-load

# Run the server, restarting on changes
dev:
    PORT="${DEV_PORT:-3000}" bun --watch server/index.ts

# Run the web ui, on its own port, restarting on changes
web-dev:
    cd web && bun dev

# Run both the server and the ui together
dev-all:
    (PORT="${DEV_PORT:-3000}" bun --watch server/index.ts) &
    (cd web && bun dev) &
    wait %1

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
