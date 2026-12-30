# The server image is built from the REPO ROOT (see compose.yml: context .,
# dockerfile server/Dockerfile). This monorepo is a single flat bun workspace
# (root package.json + root bun.lock); the @victor/* domain packages live in
# domains/ and storage/ and are only resolvable from the root, so the install
# must run there. The image also gets every other workspace member (the web
# ui) — that is deliberate: one frozen, reproducible build for the whole app,
# and the host's node_modules must not ride in (.dockerignore excludes it).
FROM oven/bun:1.3.14

WORKDIR /app

COPY . .
RUN bun install --frozen-lockfile \
  && mkdir -p /app/notes /app/agent \
  && chown -R bun:bun /app

USER bun
# Relative to /app (the repo root): run the composition root.
ENTRYPOINT ["bun", "server/index.ts"]
