import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const shared = fileURLToPath(
  new URL("../supabase/functions/_shared", import.meta.url),
);
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@core": `${shared}/core`,
      "@data": `${shared}/data`,
    },
  },
  server: { fs: { allow: [repoRoot] } },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/test-setup.ts"],
  },
});
