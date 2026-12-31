import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  images: {
    // Without `search`, these may have the key that src/proxy.ts adds.
    localPatterns: [{ pathname: "/monsters/**" }],
  },
  experimental: {
    // Room for the pictures attached to a message.
    serverActions: { bodySizeLimit: "7mb" },
  },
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
