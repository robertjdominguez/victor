set dotenv-load

# Run the server, restarting on changes
dev:
    PORT="${DEV_PORT:-3000}" bun --watch server/index.ts

# Run the tests
test:
    bun test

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
