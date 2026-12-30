FROM oven/bun:1.3.14

WORKDIR /app

# Copy the dependency manifest first so the install layer caches.
COPY package.json ./
RUN bun install

# The rest of the source, then a production build. NEXT_PUBLIC_* is read
# at build time — it is baked into the client bundle, so the browser can
# see it — and that is the only reason it is a build arg, not a runtime
# env. The value is the URL the *browser* reaches the api: its own
# machine (localhost) by default, or the box you dial from when remote.
ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
COPY . .
RUN bun run build

# `next start` runs the built app from .next in place (no standalone
# output is configured), so the whole tree stays and bun just launches.
ENV NODE_ENV=production
EXPOSE 3001
CMD ["bun", "start"]
