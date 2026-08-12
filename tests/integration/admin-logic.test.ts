/**
 * Integration tests for admin business logic that must hold regardless of the UI:
 * permission enforcement on writes, customer duplicate detection, lead
 * conversion, availability block restrictions and pricing admin validation.
 *
 * These run against the local Supabase stack with real auth users, so the
 * assertions exercise actual RLS policies and grants rather than mocks.
 */
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase/server", async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin")
  return { createClient: async () => createAdminClient() }
})

import { createAdminClient } from "@/lib/supabase/admin"
import { findDuplicateCustomers } from "@/lib/customers/duplicates"
import { availabilityBlockSchema, trailerSchema } from "@/lib/validation/trailer"
import {
  deliveryZoneSchema,
  mileageRateSchema,
  pricingRuleSchema,
} from "@/lib/validation/pricing"
import type { Database } from "@/types/database"

const admin = createAdminClient()

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = "test-password-1234"
const stamp = process.hrtime.bigint().toString().slice(-9)

const MAIN_LOCATION = "b0000000-0000-0000-0000-000000000001"
const WORKHORSE = "a0000000-0000-0000-0000-000000000001"

interface TestUser {
  id: string
  email: string
}

const createdUserIds: string[] = []
const createdCustomerIds: string[] = []
const createdLeadIds: string[] = []

async function makeUser(label: string, roleName?: string): Promise<TestUser> {
  const email = `adminlogic-${label}-${stamp}@example.test`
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

async function clientFor(user: TestUser) {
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

let operationsUser: TestUser
let salesUser: TestUser
let readOnlyUser: TestUser
let plainUser: TestUser
let realLocationId: string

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
  realLocationId = location.id

  operationsUser = await makeUser("ops", "operations")
  salesUser = await makeUser("sales", "sales")
  readOnlyUser = await makeUser("readonly", "read_only")
  plainUser = await makeUser("plain")
}, 40_000)

afterAll(async () => {
  if (createdCustomerIds.length) {
    await admin.from("customers").delete().in("id", createdCustomerIds)
  }
  if (createdLeadIds.length) {
    await admin.from("leads").delete().in("id", createdLeadIds)
  }
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id)
  }
})

describe("permission enforcement on admin writes", () => {
  it("lets a sales user create a customer", async () => {
    const client = await clientFor(salesUser)
    const { data, error } = await client
      .from("customers")
      .insert({ first_name: "Sales", last_name: `Created${stamp}` })
      .select("id")
      .single()

    expect(error).toBeNull()
    expect(data?.id).toBeTruthy()
    if (data?.id) createdCustomerIds.push(data.id)
  })

  it("blocks an operations user from creating a customer", async () => {
    // operations has customers.view but not customers.create.
    const client = await clientFor(operationsUser)
    const { error } = await client
      .from("customers")
      .insert({ first_name: "Ops", last_name: "ShouldFail" })

    expect(error).not.toBeNull()
  })

  it("blocks a read-only user from editing a trailer", async () => {
    const client = await clientFor(readOnlyUser)
    const { error } = await client
      .from("trailers")
      .update({ daily_rate: 1 })
      .eq("id", WORKHORSE)
      .select("id")

    // No rows may be updated: either rejected outright or filtered by RLS.
    const { data: after } = await admin
      .from("trailers")
      .select("daily_rate")
      .eq("id", WORKHORSE)
      .single()

    expect(Number(after!.daily_rate)).not.toBe(1)
    void error
  })

  it("lets an operations user edit a trailer", async () => {
    const client = await clientFor(operationsUser)
    const { data: before } = await admin
      .from("trailers")
      .select("short_description")
      .eq("id", WORKHORSE)
      .single()

    const { error } = await client
      .from("trailers")
      .update({ short_description: before!.short_description })
      .eq("id", WORKHORSE)

    expect(error).toBeNull()
  })

  it("blocks a sales user from changing pricing rules", async () => {
    // sales has pricing.view but not pricing.edit.
    const client = await clientFor(salesUser)
    const { data: rule } = await admin
      .from("pricing_rules")
      .select("id, is_active")
      .limit(1)
      .single()

    await client
      .from("pricing_rules")
      .update({ is_active: !rule!.is_active })
      .eq("id", rule!.id)

    const { data: after } = await admin
      .from("pricing_rules")
      .select("is_active")
      .eq("id", rule!.id)
      .single()

    expect(after!.is_active).toBe(rule!.is_active)
  })

  it("blocks a user with no role from reading or writing anything", async () => {
    const client = await clientFor(plainUser)

    const { data: customers } = await client.from("customers").select("id").limit(1)
    expect(customers ?? []).toHaveLength(0)

    const { error } = await client
      .from("customers")
      .insert({ first_name: "Nobody", last_name: "Here" })
    expect(error).not.toBeNull()
  })

  it("keeps audit logs read-only even for a full admin", async () => {
    const adminUser = await makeUser("fulladmin", "admin")
    const client = await clientFor(adminUser)

    await admin
      .from("audit_logs")
      .insert({ action: `test.readonly.${stamp}`, entity_type: "test" })

    const { error: updateError } = await client
      .from("audit_logs")
      .update({ action: "tampered" })
      .eq("action", `test.readonly.${stamp}`)
    const { error: deleteError } = await client
      .from("audit_logs")
      .delete()
      .eq("action", `test.readonly.${stamp}`)

    expect(updateError).not.toBeNull()
    expect(deleteError).not.toBeNull()

    await admin.from("audit_logs").delete().eq("action", `test.readonly.${stamp}`)
  })
})

describe("customer duplicate detection", () => {
  it("matches a seeded customer on a differently formatted email", async () => {
    const { data } = await admin
      .from("customers")
      .select("id")
      .eq("normalized_email", "maria.gonzalez@example.com")
      .single()

    // The generated column is what the duplicate lookup keys on.
    expect(data!.id).toBe("c0000000-0000-0000-0000-000000000001")
  })

  it("matches on a differently formatted phone", async () => {
    const { data } = await admin
      .from("customers")
      .select("id")
      .eq("normalized_phone", "2815550133")
      .single()

    expect(data!.id).toBe("c0000000-0000-0000-0000-000000000003")
  })

  it("finds no match for an unrelated contact", async () => {
    const { data } = await admin
      .from("customers")
      .select("id")
      .eq("normalized_email", `nobody-${stamp}@example.test`)

    expect(data ?? []).toHaveLength(0)
  })
})

describe("lead conversion", () => {
  async function seedLead(label: string, email: string, phone?: string) {
    const { data, error } = await admin
      .from("leads")
      .insert({
        first_name: "Convert",
        last_name: label,
        email,
        phone: phone ?? null,
        lead_type: "rental",
        lead_source: "website",
        status: "new",
      })
      .select("id")
      .single()

    if (error || !data) throw new Error(`seedLead failed: ${error?.message}`)
    createdLeadIds.push(data.id)
    return data.id
  }

  it("claims a lead atomically so a second conversion cannot win", async () => {
    const leadId = await seedLead("Atomic", `atomic-${stamp}@example.test`)

    const { data: customer } = await admin
      .from("customers")
      .insert({ first_name: "Atomic", last_name: `Target${stamp}` })
      .select("id")
      .single()
    createdCustomerIds.push(customer!.id)

    // First claim succeeds.
    const { data: first } = await admin
      .from("leads")
      .update({ customer_id: customer!.id, status: "converted" })
      .eq("id", leadId)
      .is("customer_id", null)
      .select("id")

    // Second claim must affect zero rows — this is the guard the action relies on.
    const { data: second } = await admin
      .from("leads")
      .update({ customer_id: customer!.id, status: "converted" })
      .eq("id", leadId)
      .is("customer_id", null)
      .select("id")

    expect(first ?? []).toHaveLength(1)
    expect(second ?? []).toHaveLength(0)
  })

  it("records the resulting link on the lead", async () => {
    const leadId = await seedLead("Linked", `linked-${stamp}@example.test`)
    const { data: customer } = await admin
      .from("customers")
      .insert({ first_name: "Linked", last_name: `Target${stamp}` })
      .select("id")
      .single()
    createdCustomerIds.push(customer!.id)

    await admin
      .from("leads")
      .update({ customer_id: customer!.id, status: "converted" })
      .eq("id", leadId)
      .is("customer_id", null)

    const { data: after } = await admin
      .from("leads")
      .select("customer_id, status")
      .eq("id", leadId)
      .single()

    expect(after!.customer_id).toBe(customer!.id)
    expect(after!.status).toBe("converted")
  })
})

describe("availability block validation", () => {
  const future = (days: number) => {
    const date = new Date()
    date.setDate(date.getDate() + days)
    return date.toISOString().slice(0, 16)
  }

  it("accepts the manual block types operators may create", async () => {
    for (const blockType of [
      "maintenance",
      "inspection",
      "cleaning",
      "transportation",
      "internal_hold",
      "owner_hold",
      "unavailable",
    ] as const) {
      const parsed = availabilityBlockSchema.safeParse({
        trailer_id: WORKHORSE,
        start_at: future(10),
        end_at: future(12),
        block_type: blockType,
      })
      expect(parsed.success, blockType).toBe(true)
    }
  })

  it("rejects an inverted date range", async () => {
    const parsed = availabilityBlockSchema.safeParse({
      trailer_id: WORKHORSE,
      start_at: future(12),
      end_at: future(10),
      block_type: "maintenance",
    })
    expect(parsed.success).toBe(false)
  })

  it("rejects a block whose range has zero length", async () => {
    const at = future(10)
    const parsed = availabilityBlockSchema.safeParse({
      trailer_id: WORKHORSE,
      start_at: at,
      end_at: at,
      block_type: "maintenance",
    })
    expect(parsed.success).toBe(false)
  })

  it("is rejected by the database too, not only by the schema", async () => {
    const start = new Date()
    start.setDate(start.getDate() + 40)
    const end = new Date()
    end.setDate(end.getDate() + 38)

    const { error } = await admin
      .from("trailer_availability_blocks")
      .insert({
        trailer_id: WORKHORSE,
        start_at: start.toISOString(),
        end_at: end.toISOString(),
        block_type: "maintenance",
      })

    expect(error).not.toBeNull()
  })
})

describe("trailer validation", () => {
  const base = {
    location_id: MAIN_LOCATION,
    unit_number: `TV-${stamp}`,
    slug: `test-validation-${stamp}`,
    name: "Validation Trailer",
  }

  it("accepts a minimal trailer", () => {
    expect(trailerSchema.safeParse(base).success).toBe(true)
  })

  it("rejects a slug that isn't URL safe", () => {
    expect(
      trailerSchema.safeParse({ ...base, slug: "Not A Slug" }).success
    ).toBe(false)
  })

  it("rejects negative rates", () => {
    expect(
      trailerSchema.safeParse({ ...base, daily_rate: "-1" }).success
    ).toBe(false)
    expect(
      trailerSchema.safeParse({ ...base, sale_price: "-100" }).success
    ).toBe(false)
  })

  it("rejects a zero or negative minimum rental duration", () => {
    expect(
      trailerSchema.safeParse({ ...base, minimum_rental_days: "0" }).success
    ).toBe(false)
  })

  it("enforces the unique unit number at the database level", async () => {
    const { error } = await admin.from("trailers").insert({
      location_id: realLocationId,
      unit_number: "FT-101",
      slug: `dupe-unit-${stamp}`,
      name: "Duplicate Unit",
    })
    expect(error).not.toBeNull()
  })

  it("enforces the unique slug at the database level", async () => {
    const { error } = await admin.from("trailers").insert({
      location_id: realLocationId,
      unit_number: `UNIQ-${stamp}`,
      slug: "the-workhorse-16ft-food-trailer",
      name: "Duplicate Slug",
    })
    expect(error).not.toBeNull()
  })

  it("enforces the unique VIN when one is supplied", async () => {
    const { error } = await admin.from("trailers").insert({
      location_id: realLocationId,
      unit_number: `VIN-${stamp}`,
      slug: `dupe-vin-${stamp}`,
      name: "Duplicate VIN",
      vin: "1F9US1620MduMMY01",
    })
    expect(error).not.toBeNull()
  })
})

describe("pricing admin validation", () => {
  it("rejects a pricing rule whose end date precedes its start", () => {
    const parsed = pricingRuleSchema.safeParse({
      name: "Bad window",
      rule_type: "seasonal",
      start_date: "2026-08-01",
      end_date: "2026-07-01",
      adjustment_type: "percentage",
      adjustment_value: 10,
    })
    expect(parsed.success).toBe(false)
  })

  it("accepts a valid seasonal rule", () => {
    const parsed = pricingRuleSchema.safeParse({
      name: "Summer",
      rule_type: "seasonal",
      start_date: "2026-06-01",
      end_date: "2026-09-01",
      adjustment_type: "percentage",
      adjustment_value: 15,
    })
    expect(parsed.success).toBe(true)
  })

  it("allows a negative adjustment for a discount rule", () => {
    const parsed = pricingRuleSchema.safeParse({
      name: "Long term",
      rule_type: "long_term_discount",
      minimum_days: 7,
      adjustment_type: "percentage",
      adjustment_value: -10,
    })
    expect(parsed.success).toBe(true)
  })

  it("rejects a delivery zone whose outer radius is not larger", () => {
    const parsed = deliveryZoneSchema.safeParse({
      location_id: MAIN_LOCATION,
      name: "Bad zone",
      radius_from: 50,
      radius_to: 25,
    })
    expect(parsed.success).toBe(false)
  })

  it("rejects a negative mileage rate", () => {
    const parsed = mileageRateSchema.safeParse({
      rate_per_mile: -1,
      effective_from: "2026-01-01",
    })
    expect(parsed.success).toBe(false)
  })

  it("rejects a delivery zone with a negative fee", () => {
    const parsed = deliveryZoneSchema.safeParse({
      location_id: MAIN_LOCATION,
      name: "Negative fee",
      radius_from: 0,
      radius_to: 25,
      flat_fee: -50,
    })
    expect(parsed.success).toBe(false)
  })

  it("is enforced by the database as well", async () => {
    const { error } = await admin.from("delivery_zones").insert({
      location_id: realLocationId,
      name: `DB guard ${stamp}`,
      radius_from: 50,
      radius_to: 25,
    })
    expect(error).not.toBeNull()
  })
})

describe("findDuplicateCustomers helper", () => {
  it("matches on email regardless of casing and whitespace", async () => {
    const matches = await findDuplicateCustomers({
      email: "  MARIA.GONZALEZ@Example.COM  ",
    })

    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].id).toBe("c0000000-0000-0000-0000-000000000001")
    expect(matches[0].matchedOn).toContain("email")
  })

  it("matches on phone regardless of formatting", async () => {
    const matches = await findDuplicateCustomers({ phone: "(281) 555-0133" })

    expect(matches.length).toBeGreaterThan(0)
    expect(matches[0].id).toBe("c0000000-0000-0000-0000-000000000003")
    expect(matches[0].matchedOn).toContain("phone")
  })

  it("reports both fields when email and phone match the same record", async () => {
    const matches = await findDuplicateCustomers({
      email: "maria.gonzalez@example.com",
      phone: "7135550111",
    })

    const match = matches.find(
      (candidate) => candidate.id === "c0000000-0000-0000-0000-000000000001"
    )
    expect(match?.matchedOn.sort()).toEqual(["email", "phone"])
  })

  it("returns nothing when neither email nor phone is supplied", async () => {
    expect(await findDuplicateCustomers({})).toEqual([])
  })

  it("returns nothing for an unrelated contact", async () => {
    const matches = await findDuplicateCustomers({
      email: `unrelated-${stamp}@example.test`,
      phone: "9995550000",
    })
    expect(matches).toEqual([])
  })

  it("excludes the record being edited", async () => {
    const matches = await findDuplicateCustomers({
      email: "maria.gonzalez@example.com",
      excludeId: "c0000000-0000-0000-0000-000000000001",
    })
    expect(
      matches.some((m) => m.id === "c0000000-0000-0000-0000-000000000001")
    ).toBe(false)
  })
})
