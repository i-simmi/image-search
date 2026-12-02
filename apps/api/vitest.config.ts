import { defineConfig } from "vitest/config";

// Tests never open a network connection: the Claude and Unsplash calls are faked or replayed from fixtures.
export default defineConfig({
  test: { environment: "node", include: ["test/**/*.test.ts"] },
});
