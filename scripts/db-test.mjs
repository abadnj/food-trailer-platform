/**
 * Runs the SQL constraint and function suite against the local database.
 *
 * The suite is a single transactional psql script that raises on the first
 * failed assertion and rolls back, rather than a pgTAP plan — so it is run
 * directly instead of through `supabase test db`, whose runner expects TAP
 * output and reports a parse failure on this format.
 *
 * Exits non-zero if any assertion fails, so it works as a CI gate.
 */
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { basename, dirname, join } from "node:path"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const testFile = join(root, "supabase", "tests", "database.test.sql")

const dbUrl =
  process.env.SUPABASE_DB_URL ??
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres"

if (!/127\.0\.0\.1|localhost/.test(dbUrl)) {
  console.error(
    "Refusing to run: this suite writes and rolls back against a development database only."
  )
  process.exit(1)
}

let sql
try {
  sql = readFileSync(testFile, "utf8")
} catch {
  console.error(`Could not read ${testFile}`)
  process.exit(1)
}

const psqlArgs = ["-v", "ON_ERROR_STOP=1", "--no-psqlrc"]
const container = `supabase_db_${basename(root)}`

// Prefer a local psql client; fall back to the one inside the Supabase
// container, since the documented setup only requires Docker and the CLI.
const attempts = [
  { command: "psql", args: [...psqlArgs, "-d", dbUrl] },
  {
    command: "docker",
    args: ["exec", "-i", container, "psql", ...psqlArgs, "-U", "postgres", "-d", "postgres"],
  },
]

let result
for (const attempt of attempts) {
  result = spawnSync(attempt.command, attempt.args, {
    input: sql,
    encoding: "utf8",
    env: { ...process.env, MSYS_NO_PATHCONV: "1" },
  })
  if (!result.error) break
}

if (result.error) {
  console.error(
    "Could not reach the database. Start the stack with `npx supabase start`, " +
      "or install the PostgreSQL client so `psql` is on PATH."
  )
  process.exit(1)
}

const output = `${result.stdout ?? ""}${result.stderr ?? ""}`
process.stdout.write(output)

if (result.status !== 0 || /FAIL:/.test(output)) {
  console.error("\nDatabase tests FAILED.")
  process.exit(1)
}

if (!/All database tests passed/.test(output)) {
  console.error(
    "\nDatabase tests did not report success — treating that as a failure."
  )
  process.exit(1)
}

console.log("\nDatabase tests passed.")
