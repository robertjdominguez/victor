import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Remote dev: allow the tailnet IP + tailscale hostname to request dev
     assets and the HMR websocket. localhost is always allowed. */
  allowedDevOrigins: [
    "100.74.224.2",            // tailnet IP
    "my-machine",              // MagicDNS short name
    "my-machine.my-tailnet.ts.net", // full ts.net name
  ],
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
