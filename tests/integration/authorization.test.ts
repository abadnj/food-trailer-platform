/**
 * Integration tests for authentication, roles and Row Level Security.
 *
 * Creates real auth users against the local Supabase stack and queries the
 * API as those users, so the assertions exercise the actual RLS policies and
 * table grants rather than a mock of them.
 */
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"
import type { Database } from "@/types/database"

const admin = createAdminClient()

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const stamp = process.hrtime.bigint().toString().slice(-9)
const PASSWORD = "test-password-1234"

interface TestUser {
  id: string
  email: string
}

const createdUserIds: string[] = []

/** Creates a confirmed auth user and optionally grants it a role. */
async function createUser(label: string, roleName?: string): Promise<TestUser> {
  const email = `authtest-${label}-${stamp}@example.test`

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (error || !data.user) {
    throw new Error(`Could not create test user: ${error?.message}`)
  }
  createdUserIds.push(data.user.id)

  if (roleName) {
    const { data: role } = await admin
      .from("roles")
      .select("id")
      .eq("name", roleName)
      .single()
    await admin
      .from("user_roles")
      .insert({ user_id: data.user.id, role_id: role!.id })
  }

  return { id: data.user.id, email }
}

/** Signs in and returns a client scoped to that user's session. */
async function clientFor(user: TestUser) {
  const client = createSupabaseClient<Database>(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await client.auth.signInWithPassword({
    email: user.email,
    password: PASSWORD,
  })
  if (error) throw new Error(`Sign-in failed: ${error.message}`)
  return client
}

const anonClient = createSupabaseClient<Database>(SUPABASE_URL, ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

let adminUser: TestUser
let salesUser: TestUser
let plainUser: TestUser

beforeAll(async () => {
  const { error } = await admin.from("trailers").select("id").limit(1)
  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }

  adminUser = await createUser("admin", "admin")
  salesUser = await createUser("sales", "sales")
  plainUser = await createUser("plain")
}, 30_000)

afterAll(async () => {
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id)
  }
})

describe("profile creation trigger", () => {
  it("creates a profile row for every new auth user", async () => {
    const { data: profile } = await admin
      .from("profiles")
      .select("id, email, status")
      .eq("id", plainUser.id)
      .maybeSingle()

    expect(profile).not.toBeNull()
    expect(profile!.email).toBe(plainUser.email)
    expect(profile!.status).toBe("active")
  })
})

describe("permission resolution", () => {
  it("reports the granted permissions for a role-holding user", async () => {
    const client = await clientFor(adminUser)
    const { data } = await client.rpc("get_my_permissions")

    const permissions = new Set((data ?? []).map(String))
    expect(permissions.has("admin.access")).toBe(true)
    expect(permissions.has("customers.view")).toBe(true)
    expect(permissions.has("settings.edit")).toBe(true)
  })

  it("scopes a sales user to its own permission set", async () => {
    const client = await clientFor(salesUser)
    const { data } = await client.rpc("get_my_permissions")

    const permissions = new Set((data ?? []).map(String))
    expect(permissions.has("admin.access")).toBe(true)
    expect(permissions.has("customers.edit")).toBe(true)
    // Sales staff can read pricing but not change it, and cannot touch settings.
    expect(permissions.has("pricing.view")).toBe(true)
    expect(permissions.has("pricing.edit")).toBe(false)
    expect(permissions.has("settings.edit")).toBe(false)
  })

  it("gives a user with no role no permissions at all", async () => {
    const client = await clientFor(plainUser)
    const { data } = await client.rpc("get_my_permissions")
    expect(data ?? []).toHaveLength(0)
  })
})

describe("RLS — private data", () => {
  it("lets a permitted user read customers", async () => {
    const client = await clientFor(adminUser)
    const { data, error } = await client.from("customers").select("id").limit(5)

    expect(error).toBeNull()
    expect((data ?? []).length).toBeGreaterThan(0)
  })

  it("returns no customers to a user without the permission", async () => {
    const client = await clientFor(plainUser)
    const { data, error } = await client.from("customers").select("id").limit(5)

    // RLS filters every row rather than erroring.
    expect(error).toBeNull()
    expect(data ?? []).toHaveLength(0)
  })

  it("blocks an unpermitted user from writing a customer", async () => {
    const client = await clientFor(plainUser)
    const { error } = await client
      .from("customers")
      .insert({ first_name: "Should", last_name: "Fail" })

    expect(error).not.toBeNull()
  })

  it("hides leads and quotes from an unpermitted user", async () => {
    const client = await clientFor(plainUser)

    const { data: leads } = await client.from("leads").select("id").limit(5)
    const { data: quotes } = await client.from("quotes").select("id").limit(5)

    expect(leads ?? []).toHaveLength(0)
    expect(quotes ?? []).toHaveLength(0)
  })

  it("denies anonymous visitors any access to private tables", async () => {
    for (const table of ["customers", "leads", "quotes", "audit_logs"] as const) {
      const { data, error } = await anonClient.from(table).select("id").limit(1)
      // No grant for anon: the request is rejected outright.
      expect(error, `${table} should be unreadable by anon`).not.toBeNull()
      expect(data).toBeNull()
    }
  })
})

describe("RLS — public catalog", () => {
  it("lets anonymous visitors read website-visible trailers only", async () => {
    const { data, error } = await anonClient
      .from("trailers")
      .select("id, website_visible")

    expect(error).toBeNull()
    expect((data ?? []).length).toBeGreaterThan(0)
    expect((data ?? []).every((t) => t.website_visible)).toBe(true)
  })

  it("hides the retired, non-visible trailer from the public", async () => {
    const { data } = await anonClient
      .from("trailers")
      .select("id")
      .eq("slug", "retired-12ft-unit")

    expect(data ?? []).toHaveLength(0)
  })

  it("blocks anonymous writes to the catalog", async () => {
    const { error } = await anonClient
      .from("trailers")
      .update({ daily_rate: 1 })
      .eq("slug", "the-workhorse-16ft-food-trailer")

    expect(error).not.toBeNull()
  })

  it("exposes public settings but not private ones", async () => {
    const { data } = await anonClient
      .from("system_settings")
      .select("key, is_public")

    const keys = (data ?? []).map((s) => s.key)
    expect(keys).toContain("company_name")
    expect(keys).not.toContain("reservation_hold_minutes")
    expect((data ?? []).every((s) => s.is_public)).toBe(true)
  })

  it("lets anonymous visitors check availability through the function", async () => {
    const { data, error } = await anonClient.rpc("is_trailer_available", {
      p_trailer_id: "a0000000-0000-0000-0000-000000000002",
      p_requested_start: new Date().toISOString(),
      p_requested_end: new Date(Date.now() + 86_400_000).toISOString(),
    })

    expect(error).toBeNull()
    // The seeded Big Tex rental covers today.
    expect(data).toBe(false)
  })
})

describe("append-only logs", () => {
  it("does not allow an admin to update or delete audit records", async () => {
    await admin.from("audit_logs").insert({
      action: "test.entry",
      entity_type: "test",
    })

    const client = await clientFor(adminUser)

    const { error: updateError } = await client
      .from("audit_logs")
      .update({ action: "tampered" })
      .eq("action", "test.entry")
    const { error: deleteError } = await client
      .from("audit_logs")
      .delete()
      .eq("action", "test.entry")

    // No UPDATE/DELETE grant exists for authenticated users on this table.
    expect(updateError).not.toBeNull()
    expect(deleteError).not.toBeNull()

    await admin.from("audit_logs").delete().eq("action", "test.entry")
  })
})
