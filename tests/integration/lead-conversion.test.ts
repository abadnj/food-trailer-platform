/**
 * Lead conversion atomicity.
 *
 * Conversion touches two tables and must never leave a customer created while
 * the lead stays unconverted. These tests drive the database function directly
 * so the transaction boundary itself is what's under test, not the UI around it.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"

const admin = createAdminClient()
const stamp = process.hrtime.bigint().toString().slice(-9)

const createdLeadIds: string[] = []
const createdCustomerIds: string[] = []

async function seedLead(label: string, overrides: Record<string, unknown> = {}) {
  const { data, error } = await admin
    .from("leads")
    .insert({
      first_name: "Convert",
      last_name: label,
      email: `conv-${label}-${stamp}@example.test`,
      phone: "7135558888",
      lead_type: "rental",
      lead_source: "website",
      status: "new",
      ...overrides,
    })
    .select("id")
    .single()

  if (error || !data) throw new Error(`seedLead failed: ${error?.message}`)
  createdLeadIds.push(data.id)
  return data.id
}

/** Counts customers so orphan creation is detectable. */
async function customerCount() {
  const { count } = await admin
    .from("customers")
    .select("id", { count: "exact", head: true })
  return count ?? 0
}

beforeAll(async () => {
  const { error } = await admin.from("leads").select("id").limit(1)
  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }
}, 30_000)

afterAll(async () => {
  if (createdLeadIds.length) {
    await admin.from("lead_activities").delete().in("lead_id", createdLeadIds)
    await admin.from("leads").delete().in("id", createdLeadIds)
  }
  if (createdCustomerIds.length) {
    await admin.from("customers").delete().in("id", createdCustomerIds)
  }
})

describe("convert_lead_to_customer", () => {
  it("creates a customer, claims the lead and logs an activity in one go", async () => {
    const leadId = await seedLead("new")

    const { data, error } = await admin
      .rpc("convert_lead_to_customer", { p_lead_id: leadId, p_actor: undefined })
      .single()

    expect(error).toBeNull()
    expect(data!.reused_existing).toBe(false)
    createdCustomerIds.push(data!.customer_id)

    const { data: lead } = await admin
      .from("leads")
      .select("customer_id, status")
      .eq("id", leadId)
      .single()

    expect(lead!.customer_id).toBe(data!.customer_id)
    expect(lead!.status).toBe("converted")

    const { data: activities } = await admin
      .from("lead_activities")
      .select("notes")
      .eq("lead_id", leadId)
      .eq("activity_type", "status_change")

    expect(
      (activities ?? []).some((a) => a.notes?.includes("new customer created"))
    ).toBe(true)
  })

  it("links to an existing customer when one is chosen", async () => {
    const leadId = await seedLead("linked")
    const { data: target } = await admin
      .from("customers")
      .insert({ first_name: "Existing", last_name: `Target${stamp}` })
      .select("id")
      .single()
    createdCustomerIds.push(target!.id)

    const before = await customerCount()

    const { data, error } = await admin
      .rpc("convert_lead_to_customer", {
        p_lead_id: leadId,
        p_actor: undefined,
        p_target_customer_id: target!.id,
      })
      .single()

    expect(error).toBeNull()
    expect(data!.customer_id).toBe(target!.id)
    expect(data!.reused_existing).toBe(true)
    // Linking must not also create a customer.
    expect(await customerCount()).toBe(before)
  })

  it("refuses to convert an already-converted lead", async () => {
    const leadId = await seedLead("twice")

    const first = await admin
      .rpc("convert_lead_to_customer", { p_lead_id: leadId, p_actor: undefined })
      .single()
    createdCustomerIds.push(first.data!.customer_id)

    const before = await customerCount()
    const second = await admin
      .rpc("convert_lead_to_customer", { p_lead_id: leadId, p_actor: undefined })
      .single()

    expect(second.error).not.toBeNull()
    expect(second.error!.message).toContain("LEAD_ALREADY_CONVERTED")
    // The rejected second attempt must not have created an orphan.
    expect(await customerCount()).toBe(before)
  })

  it("creates no orphan customer when the target customer does not exist", async () => {
    const leadId = await seedLead("badtarget")
    const before = await customerCount()

    const { error } = await admin
      .rpc("convert_lead_to_customer", {
        p_lead_id: leadId,
        p_actor: undefined,
        p_target_customer_id: "00000000-0000-0000-0000-0000000000ff",
      })
      .single()

    expect(error).not.toBeNull()
    expect(error!.message).toContain("TARGET_CUSTOMER_NOT_FOUND")
    expect(await customerCount()).toBe(before)

    // And the lead is untouched, so it can still be converted properly later.
    const { data: lead } = await admin
      .from("leads")
      .select("customer_id, status")
      .eq("id", leadId)
      .single()
    expect(lead!.customer_id).toBeNull()
    expect(lead!.status).toBe("new")
  })

  it("errors on a lead that does not exist", async () => {
    const { error } = await admin
      .rpc("convert_lead_to_customer", {
        p_lead_id: "00000000-0000-0000-0000-0000000000ff",
        p_actor: undefined,
      })
      .single()

    expect(error).not.toBeNull()
    expect(error!.message).toContain("LEAD_NOT_FOUND")
  })

  it("lets only one of two concurrent conversions succeed", async () => {
    const leadId = await seedLead("race")
    const before = await customerCount()

    const [a, b] = await Promise.allSettled([
      admin
        .rpc("convert_lead_to_customer", { p_lead_id: leadId, p_actor: undefined })
        .single(),
      admin
        .rpc("convert_lead_to_customer", { p_lead_id: leadId, p_actor: undefined })
        .single(),
    ])

    const results = [a, b].map((settled) =>
      settled.status === "fulfilled" ? settled.value : { data: null, error: settled.reason }
    )
    const succeeded = results.filter((r) => r.data && !r.error)
    const failed = results.filter((r) => r.error)

    expect(succeeded).toHaveLength(1)
    expect(failed).toHaveLength(1)
    for (const r of succeeded) createdCustomerIds.push(r.data!.customer_id)

    // Exactly one customer created despite two simultaneous attempts.
    expect(await customerCount()).toBe(before + 1)

    const { data: lead } = await admin
      .from("leads")
      .select("customer_id, status")
      .eq("id", leadId)
      .single()
    expect(lead!.customer_id).toBe(succeeded[0].data!.customer_id)
    expect(lead!.status).toBe("converted")
  })

  it("carries the lead's details onto the new customer", async () => {
    const leadId = await seedLead("details", {
      company_name: `Race Co ${stamp}`,
      lead_source: "referral",
    })

    const { data } = await admin
      .rpc("convert_lead_to_customer", { p_lead_id: leadId, p_actor: undefined })
      .single()
    createdCustomerIds.push(data!.customer_id)

    const { data: customer } = await admin
      .from("customers")
      .select("customer_type, company_name, lead_source, status, normalized_email")
      .eq("id", data!.customer_id)
      .single()

    // A lead with a company becomes a business customer.
    expect(customer!.customer_type).toBe("business")
    expect(customer!.company_name).toBe(`Race Co ${stamp}`)
    expect(customer!.lead_source).toBe("referral")
    expect(customer!.status).toBe("active")
    // The generated normalization column is populated for future dedupe.
    expect(customer!.normalized_email).toBe(
      `conv-details-${stamp}@example.test`.toLowerCase()
    )
  })
})
