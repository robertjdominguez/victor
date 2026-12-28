import type { NextConfig } from "next";

/**
 * The one choice the dev server makes here: which origins may drive it.
 *
 * Dev Next blocks its dev resources (hmr, react-refresh) to origins it does
 * not know — localhost and kin are known; the hostname of a tailnet serve
 * is not, and from there the ui would load but not move. The origins are
 * declared per machine in `.env` (the example is committed), as a
 * comma-separated list of hostnames, so the code carries no machine names
 * at all and every environment declares its own.
 *
 * With nothing declared, the config carries no key and the dev server is
 * exactly as shipped: drivable from the loopback, silent to the tailnet.
 */
const allowedDevOrigins = (process.env.DEV_UI_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);

const nextConfig: NextConfig = {
  reactStrictMode: false,
  experimental: {
    optimizePackageImports: ["@mantine/core", "@mantine/hooks"],
  },
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
};

export default nextConfig;
