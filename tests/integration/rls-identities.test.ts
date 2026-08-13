/**
 * RLS guarantees for the three identities the platform actually serves.
 *
 * The customer identity is the important one here: a signed-in customer must
 * gain nothing beyond their own records simply by being authenticated. This
 * file exists to make that guarantee regression-proof rather than something
 * re-checked by hand.
 */
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"
import type { Database } from "@/types/database"

const admin = createAdminClient()
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = "rls-test-password-1234"
const stamp = process.hrtime.bigint().toString().slice(-9)

/** Tables no anonymous visitor may read under any circumstances. */
const PRIVATE_TABLES = [
  "customers",
  "customer_addresses",
  "customer_contacts",
  "leads",
  "lead_activities",
  "quotes",
  "quote_items",
  "profiles",
  "roles",
  "permissions",
  "role_permissions",
  "user_roles",
  "audit_logs",
  "activity_logs",
  "trailer_availability_blocks",
  "pricing_rules",
  "fee_types",
  "mileage_rates",
  "integration_connections",
  "integration_events",
  "webhook_events",
] as const

/** Tables the public website legitimately reads. */
const PUBLIC_TABLES = [
  "locations",
  "trailer_categories",
  "trailers",
  "trailer_features",
  "trailer_feature_assignments",
  "trailer_equipment",
  "trailer_photos",
  "delivery_zones",
  "system_settings",
] as const

const anonClient = createSupabaseClient<Database>(SUPABASE_URL, ANON_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const createdUserIds: string[] = []
const createdCustomerIds: string[] = []

async function makeUser(label: string, roleName?: string) {
  const email = `rls-${label}-${stamp}@example.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`)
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

async function clientFor(user: { email: string }) {
  const client = createSupabaseClient<Database>(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await client.auth.signInWithPassword({
    email: user.email,
    password: PASSWORD,
  })
  if (error) throw new Error(`sign-in failed: ${error.message}`)
  return client
}

let customerUser: { id: string; email: string }
let ownCustomerId: string
let ownQuoteId: string
let otherCustomerId: string
let locationId: string

beforeAll(async () => {
  const { data: location, error } = await admin
    .from("locations")
    .select("id")
    .eq("code", "MAIN")
    .single()
  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }
  locationId = location.id

  // A signed-in customer, holding the `customer` role and linked to their own
  // customer record — exactly the Phase 1 portal identity.
  customerUser = await makeUser("customer", "customer")

  const { data: own } = await admin
    .from("customers")
    .insert({
      first_name: "Own",
      last_name: `Customer${stamp}`,
      email: `rls-own-${stamp}@example.test`,
      auth_user_id: customerUser.id,
      internal_notes: "SECRET-INTERNAL-NOTE",
      status: "active",
    })
    .select("id")
    .single()
  ownCustomerId = own!.id
  createdCustomerIds.push(ownCustomerId)

  const { data: other } = await admin
    .from("customers")
    .insert({
      first_name: "Other",
      last_name: `Customer${stamp}`,
      email: `rls-other-${stamp}@example.test`,
      internal_notes: "OTHER-SECRET-NOTE",
      status: "active",
    })
    .select("id")
    .single()
  otherCustomerId = other!.id
  createdCustomerIds.push(otherCustomerId)

  const { data: quote } = await admin
    .from("quotes")
    .insert({
      customer_id: ownCustomerId,
      location_id: locationId,
      quote_type: "rental",
      status: "sent",
    })
    .select("id")
    .single()
  ownQuoteId = quote!.id

  // A quote belonging to somebody else, which must stay invisible.
  await admin.from("quotes").insert({
    customer_id: otherCustomerId,
    location_id: locationId,
    quote_type: "rental",
    status: "sent",
  })
}, 40_000)

afterAll(async () => {
  await admin.from("quotes").delete().in("customer_id", createdCustomerIds)
  await admin.from("customers").delete().in("id", createdCustomerIds)
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id)
})

describe("anonymous identity", () => {
  it("cannot read any private table", async () => {
    for (const table of PRIVATE_TABLES) {
      const { data, error } = await anonClient.from(table).select("*").limit(1)
      expect(error, `${table} must be unreadable by anon`).not.toBeNull()
      expect(data, `${table} must return no rows to anon`).toBeNull()
    }
  })

  it("can read the public catalog tables", async () => {
    for (const table of PUBLIC_TABLES) {
      const { error } = await anonClient.from(table).select("*").limit(1)
      expect(error, `${table} should be readable by anon`).toBeNull()
    }
  })

  it("only sees website-visible trailers, never hidden inventory", async () => {
    const { data } = await anonClient.from("trailers").select("website_visible")
    expect((data ?? []).length).toBeGreaterThan(0)
    expect((data ?? []).every((row) => row.website_visible)).toBe(true)
  })

  it("only sees settings explicitly marked public", async () => {
    const { data } = await anonClient.from("system_settings").select("key, is_public")
    expect((data ?? []).every((row) => row.is_public)).toBe(true)
    expect((data ?? []).map((row) => row.key)).not.toContain(
      "reservation_hold_minutes"
    )
  })

  it("cannot write to the catalog", async () => {
    const { error } = await anonClient
      .from("trailers")
      .update({ daily_rate: 1 })
      .eq("slug", "the-workhorse-16ft-food-trailer")
    expect(error).not.toBeNull()
  })
})

describe("customer identity (authenticated, non-staff)", () => {
  it("gains no admin permissions from being authenticated", async () => {
    const client = await clientFor(customerUser)
    const { data } = await client.rpc("get_my_permissions")
    // The `customer` role deliberately carries no admin permissions at all.
    expect(data ?? []).toHaveLength(0)
  })

  it("sees only its own customer record", async () => {
    const client = await clientFor(customerUser)
    const { data } = await client.from("customers").select("id")

    const ids = (data ?? []).map((row) => row.id)
    expect(ids).toEqual([ownCustomerId])
    expect(ids).not.toContain(otherCustomerId)
  })

  it("cannot read another customer's record even by id", async () => {
    const client = await clientFor(customerUser)
    const { data } = await client
      .from("customers")
      .select("id, internal_notes")
      .eq("id", otherCustomerId)

    expect(data ?? []).toHaveLength(0)
  })

  it("sees only its own quotes", async () => {
    const client = await clientFor(customerUser)
    const { data } = await client.from("quotes").select("id, customer_id")

    expect((data ?? []).length).toBe(1)
    expect(data![0].id).toBe(ownQuoteId)
  })

  it("cannot read leads, audit logs or activity logs", async () => {
    const client = await clientFor(customerUser)

    for (const table of ["leads", "audit_logs", "activity_logs"] as const) {
      const { data } = await client.from(table).select("*").limit(5)
      expect(data ?? [], `${table} must be empty for a customer`).toHaveLength(0)
    }
  })

  it("cannot read integration records", async () => {
    const client = await clientFor(customerUser)
    for (const table of [
      "integration_connections",
      "integration_events",
      "webhook_events",
    ] as const) {
      const { data } = await client.from(table).select("*").limit(5)
      expect(data ?? [], `${table} must be empty for a customer`).toHaveLength(0)
    }
  })

  it("cannot read internal pricing configuration", async () => {
    const client = await clientFor(customerUser)
    for (const table of ["pricing_rules", "fee_types", "mileage_rates"] as const) {
      const { data } = await client.from(table).select("*").limit(5)
      expect(data ?? [], `${table} must be empty for a customer`).toHaveLength(0)
    }
  })

  it("cannot read availability block reasons", async () => {
    const client = await clientFor(customerUser)
    const { data } = await client
      .from("trailer_availability_blocks")
      .select("*")
      .limit(5)
    expect(data ?? []).toHaveLength(0)
  })

  it("cannot escalate by inserting its own role assignment", async () => {
    const client = await clientFor(customerUser)
    const { data: adminRole } = await admin
      .from("roles")
      .select("id")
      .eq("name", "super_admin")
      .single()

    const { error } = await client
      .from("user_roles")
      .insert({ user_id: customerUser.id, role_id: adminRole!.id })

    expect(error).not.toBeNull()

    // And the escalation genuinely did not land.
    const { data: after } = await admin
      .from("user_roles")
      .select("role_id, roles(name)")
      .eq("user_id", customerUser.id)
    const roleNames = (after ?? []).map((row) => row.roles?.name)
    expect(roleNames).not.toContain("super_admin")
  })

  it("cannot edit its own customer record directly", async () => {
    const client = await clientFor(customerUser)
    await client
      .from("customers")
      .update({ status: "active", internal_notes: "self-edited" })
      .eq("id", ownCustomerId)

    const { data: after } = await admin
      .from("customers")
      .select("internal_notes")
      .eq("id", ownCustomerId)
      .single()

    // Editing customer records is staff-only, even for the account owner.
    expect(after!.internal_notes).toBe("SECRET-INTERNAL-NOTE")
  })

  it("cannot create trailers, quotes or leads", async () => {
    const client = await clientFor(customerUser)

    const trailer = await client.from("trailers").insert({
      location_id: locationId,
      unit_number: `RLS-${stamp}`,
      slug: `rls-${stamp}`,
      name: "Should fail",
    })
    const quote = await client
      .from("quotes")
      .insert({ location_id: locationId, quote_type: "rental" })
    const lead = await client
      .from("leads")
      .insert({ first_name: "Should", last_name: "Fail" })

    expect(trailer.error).not.toBeNull()
    expect(quote.error).not.toBeNull()
    expect(lead.error).not.toBeNull()
  })
})

describe("staff identity is permission-scoped, not blanket", () => {
  it("gives a customer_service user read access without edit rights", async () => {
    const user = await makeUser("cs", "customer_service")
    const client = await clientFor(user)

    const { data: permissions } = await client.rpc("get_my_permissions")
    const set = new Set((permissions ?? []).map(String))

    expect(set.has("customers.view")).toBe(true)
    expect(set.has("customers.edit")).toBe(false)
    expect(set.has("pricing.edit")).toBe(false)
    expect(set.has("settings.edit")).toBe(false)

    // And the missing permission is actually enforced on write.
    const { data: target } = await admin
      .from("customers")
      .select("id, first_name")
      .eq("id", otherCustomerId)
      .single()

    await client
      .from("customers")
      .update({ first_name: "Tampered" })
      .eq("id", otherCustomerId)

    const { data: after } = await admin
      .from("customers")
      .select("first_name")
      .eq("id", otherCustomerId)
      .single()

    expect(after!.first_name).toBe(target!.first_name)
  })
})
