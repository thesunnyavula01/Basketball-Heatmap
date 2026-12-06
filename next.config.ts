import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components / Partial Prefetching are off: OpenNext's Cloudflare adapter
  // doesn't fully support them yet (opennextjs-cloudflare PR #1318). Pages are
  // live game data anyway, so they render per request.
  // No Cloudflare Images binding is configured, so serve images as-is.
  images: { unoptimized: true },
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

// Lets `next dev` access Cloudflare bindings via getCloudflareContext().
import("@opennextjs/cloudflare").then((m) => m.initOpenNextCloudflareForDev());
