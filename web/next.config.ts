import type { NextConfig } from "next";
import { parseEnvOrEmpty } from "./env";

/**
 * Origins that may request dev-only assets and the HMR websocket when
 * developing through a tunnel / tailnet / remote browser. `localhost` is
 * always allowed by the dev server — this extends that to wherever you
 * dial the app from. Set `ALLOWED_DEV_ORIGINS` in `.env` as a comma-
 * separated list of hostnames (scheme and port are ignored by Next).
 *
 * e.g.  ALLOWED_DEV_ORIGINS=my-machine,100.x.y.z
 */
const allowedDevOrigins = parseEnvOrEmpty("ALLOWED_DEV_ORIGINS");

const nextConfig: NextConfig = {
  ...(allowedDevOrigins.length > 0
    ? { allowedDevOrigins }
    : {}),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
