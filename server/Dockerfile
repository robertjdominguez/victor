FROM oven/bun:1.3.14

WORKDIR /app

COPY . .
RUN bun install --frozen-lockfile && chown -R bun:bun /app

USER bun
ENTRYPOINT ["bun", "server/index.ts"]
