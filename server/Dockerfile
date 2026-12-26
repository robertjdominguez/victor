# One image, one job: run the composition root.
# Single stage on purpose: there are no runtime npm dependencies (zod is
# test-time only, @victor/* are workspace links). Split into stages the
# day a real dependency first lands.
FROM oven/bun:1.3.14

WORKDIR /app

COPY . .
# The app runs as "bun" (below), so the tree must already be theirs.
RUN bun install --frozen-lockfile && chown -R bun:bun /app

USER bun
ENTRYPOINT ["bun", "server/index.ts"]
