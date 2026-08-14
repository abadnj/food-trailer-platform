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
    // The integration suites make real round trips to local Supabase, and the
    // first test in a file also pays for lazily transforming the server module
    // graph. Vitest's 5s default is enough in a warm single-file run but not in
    // a full run, where it produced spurious timeouts in the first two tests of
    // quote-submission while the same file passed standalone. Raised so a
    // failure means the code is wrong, not that the machine was busy.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
  resolve: {
    alias: {
      // `server-only` throws when imported outside a Server Component build.
      "server-only": path.resolve(import.meta.dirname, "./tests/helpers/server-only.ts"),
      "@": path.resolve(import.meta.dirname, "./"),
    },
  },
})
