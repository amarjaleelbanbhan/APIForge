import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // cacheComponents is intentionally not enabled: the app has no server data to cache, and
  // its <Activity>-based route preservation re-runs effects on a disposed Monaco editor
  // (crash when navigating back to a page with an editor). See docs/FINAL_ENGINEERING_AUDIT.md.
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
