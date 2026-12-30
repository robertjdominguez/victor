set dotenv-load

# Run the api in the foreground.
# Store: the value of STORE (default: json on disk at ./notes and ./agent).
# Set STORE=memory for the RAM store. STORE_DIR names the json home.
# DB_URL is the Postgres connection string when STORE=postgres.
# CORS_ORIGINS: the origins allowed in from a browser. Defaults to the
# on-machine web origin; override from your environment (e.g. the tailnet /
# ts.net origins in .env) for remote dev.
dev:
    CORS_ORIGINS="${CORS_ORIGINS:-http://localhost:${DEV_UI_PORT:-3001}}" \
    PORT="${DEV_PORT:-3000}" bun --watch server/index.ts

# Run the ui in the foreground.
web-dev:
    cd web && bun dev

# Seed the same store the api uses (default: json on disk at ./notes).
# Idempotent: skips a seed whose title already exists.
# Run before 'just dev' so the five are on first load.
seed:
    bun scripts/seed.ts


# Run the tests
test:
    bun test

# Run the web ui's build
test-web:
    cd web && bun build

# Run the tests, including Postgres (needs Docker)
db-test:
    docker compose up -d --wait postgres
    DB_URL="postgres://victor:victor@localhost:${DEV_DB_PORT:-35432}/victor" bun test

# Run the MCP server over stdio
mcp:
    bun server/mcp.ts

# Run the agent-domain smoke test against the local model (ollama).
# Requires: ollama running, AGENT_MODEL set to a model it knows.
# `just mcp` is the production transport; this is the preflight that
# proves the loop and the adapter wire shape before an external client
# attempts it.
agent-smoke:
    bun scripts/agent-smoke.ts

# Scaffold a new domain. `just new-domain <name> [spec.json]`
# See docs/new-domain-cli.md for the flow and spec shape.
new-domain name="" spec="":
    #!
    if [ -n "{{spec}}" ]; then
      bun cli/bin/victor.ts new {{name}} --spec {{spec}}
    else
      bun cli/bin/victor.ts new {{name}}
    fi

# Format everything
prettier:
    bunx --bun prettier --write .

# Check formatting
prettier-check:
    bunx --bun prettier --check .

# Build and run the production stack
up:
    docker compose up -d --build
