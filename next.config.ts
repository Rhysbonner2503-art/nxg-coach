import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@coach/db", "@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/*": ["./packages/db/data/foods.csv", "./migrations/**/*.sql", "./fixtures/sample-import.json"],
    "/api/*": ["./packages/db/data/foods.csv", "./migrations/**/*.sql", "./fixtures/sample-import.json"],
    "/api/**": ["./packages/db/data/foods.csv", "./migrations/**/*.sql", "./fixtures/sample-import.json"],
  },
  reactStrictMode: true,
  devIndicators: false,
  async rewrites() {
    return {
      beforeFiles: [{ source: "/phone", destination: "/phone/index.html" }],
      fallback: [{ source: "/phone/:path*", destination: "/phone/index.html" }],
    };
  },
};

export default nextConfig;
