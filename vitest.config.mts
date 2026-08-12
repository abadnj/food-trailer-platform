import path from "node:path"
import { config as loadEnv } from "dotenv"
import { defineConfig } from "vitest/config"

// Integration tests talk to the local Supabase stack.
loadEnv({ path: ".env.local", quiet: true })

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integration tests share one database; run files serially so they don't
    // race on the records they create.
    fileParallelism: false,
  },
  resolve: {
    alias: {
      // `server-only` throws when imported outside a Server Component build.
      "server-only": path.resolve(import.meta.dirname, "./tests/helpers/server-only.ts"),
      "@": path.resolve(import.meta.dirname, "./"),
    },
  },
})
