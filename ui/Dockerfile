FROM oven/bun:1.3.14

WORKDIR /app

COPY . .
RUN bun install --frozen-lockfile && cd ui && bun run build && chown -R bun:bun /app

USER bun
WORKDIR /app/ui
ENV HOSTNAME=0.0.0.0
ENTRYPOINT ["bun", "run", "start"]
