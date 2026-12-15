import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The parent folder has its own package.json/lockfile; without this,
  // Turbopack picks it as the workspace root and can't resolve tailwindcss.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
