import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    testTimeout: 20000,
    env: {
      COACH_DEMO_LOGIN: "1",
      COACH_DEMO_PASSWORD: "demo",
    },
  },
  resolve: {
    alias: {
      "@coach/shared": path.resolve(__dirname, "../shared/src/index.ts"),
    },
  },
});
