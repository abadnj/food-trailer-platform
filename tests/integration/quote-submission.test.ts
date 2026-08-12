/**
 * Integration tests for the public quote and contact intake paths.
 *
 * These run against the local Supabase stack (`npx supabase start`) and
 * exercise the real server-side logic: customer matching, lead dedupe,
 * server-computed pricing, quote and line-item creation.
 *
 * `lib/supabase/server`'s request-scoped client is replaced with the
 * service-role client because there is no HTTP request context in a test.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"

vi.mock("@/lib/supabase/server", async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin")
  return { createClient: async () => createAdminClient() }
})

const { submitQuoteRequest } = await import("@/lib/quotes/submit")
const { createOrReuseLead, findMatchingCustomer } = await import(
  "@/lib/leads/intake"
)

const admin = createAdminClient()

const WORKHORSE = "a0000000-0000-0000-0000-000000000001"
const TACO_RIG = "a0000000-0000-0000-0000-000000000007"

// Unique per run so repeated runs don't collide on dedupe lookups.
const stamp = process.hrtime.bigint().toString().slice(-9)
const email = (label: string) => `test-${label}-${stamp}@example.test`

function futureDate(daysFromNow: number): string {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

const createdLeadIds: string[] = []
const createdQuoteIds: string[] = []

beforeAll(async () => {
  const { error } = await admin.from("trailers").select("id").limit(1)
  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }
})

afterAll(async () => {
  if (createdQuoteIds.length) {
    await admin.from("quotes").delete().in("id", createdQuoteIds)
  }
  if (createdLeadIds.length) {
    await admin.from("leads").delete().in("id", createdLeadIds)
  }
})

async function track(quoteId: string) {
  createdQuoteIds.push(quoteId)
  const { data } = await admin
    .from("quotes")
    .select("lead_id")
    .eq("id", quoteId)
    .maybeSingle()
  if (data?.lead_id) createdLeadIds.push(data.lead_id)
}

describe("submitQuoteRequest — rental", () => {
  it("creates a lead and a priced quote with line items", async () => {
    const result = await submitQuoteRequest({
      quote_type: "rental",
      trailer_id: WORKHORSE,
      requested_start_date: futureDate(30),
      requested_end_date: futureDate(32),
      delivery_preference: "pickup",
      first_name: "Rental",
      last_name: "Tester",
      email: email("rental"),
      phone: "7135551001",
    })

    await track(result.quoteId)

    expect(result.quoteNumber).toMatch(/^Q-\d{4}-\d{6}$/)

    const { data: quote } = await admin
      .from("quotes")
      .select("*, quote_items(*)")
      .eq("id", result.quoteId)
      .single()

    if (!quote) throw new Error("Quote row not found.")

    expect(quote.quote_type).toBe("rental")
    expect(quote.status).toBe("requested")
    expect(quote.trailer_id).toBe(WORKHORSE)
    expect(quote.lead_id).toBeTruthy()

    // Fees and deposit come straight off the trailer record.
    expect(Number(quote.fees_total)).toBe(175)
    expect(Number(quote.deposit_amount)).toBe(750)

    // The subtotal starts from 3 days at $275/day and may be adjusted by any
    // active pricing rule the dates happen to trigger (weekend, seasonal…),
    // so assert the relationship rather than a fixed figure.
    const baseSubtotal = 3 * 275
    expect(Number(quote.subtotal)).toBeGreaterThan(0)
    expect(Number(quote.subtotal)).toBeGreaterThanOrEqual(baseSubtotal * 0.5)
    expect(Number(quote.subtotal)).toBeLessThanOrEqual(baseSubtotal * 2)

    // The stored total must be internally consistent with its parts.
    expect(Number(quote.total)).toBeCloseTo(
      Number(quote.subtotal) +
        Number(quote.fees_total) +
        Number(quote.tax_total) +
        Number(quote.deposit_amount),
      2
    )

    expect(quote.quote_items).toHaveLength(2)
    const rentalLine = quote.quote_items.find(
      (i: { item_type: string }) => i.item_type === "rental"
    )
    expect(rentalLine).toBeDefined()
    expect(Number(rentalLine!.total)).toBe(Number(quote.subtotal))
  })

  it("creates a lead carrying the marketing attribution", async () => {
    const result = await submitQuoteRequest({
      quote_type: "rental",
      trailer_id: WORKHORSE,
      requested_start_date: futureDate(60),
      requested_end_date: futureDate(61),
      delivery_preference: "delivery",
      first_name: "Attribution",
      last_name: "Tester",
      email: email("attribution"),
      phone: "7135551002",
      utm_source: "facebook",
      utm_campaign: "fall-2026",
      landing_page: "/rentals",
    })

    await track(result.quoteId)

    const { data: quote } = await admin
      .from("quotes")
      .select("lead_id")
      .eq("id", result.quoteId)
      .single()

    if (!quote?.lead_id) throw new Error("Quote row or its lead not found.")

    const { data: lead } = await admin
      .from("leads")
      .select("lead_source, campaign, landing_page, lead_type, status")
      .eq("id", quote.lead_id)
      .single()

    if (!lead) throw new Error("Lead row not found.")

    expect(lead.lead_source).toBe("facebook")
    expect(lead.campaign).toBe("fall-2026")
    expect(lead.landing_page).toBe("/rentals")
    expect(lead.lead_type).toBe("rental")
    expect(lead.status).toBe("new")
  })

  it("reuses the quote on an immediate duplicate submission", async () => {
    const payload = {
      quote_type: "rental" as const,
      trailer_id: WORKHORSE,
      requested_start_date: futureDate(90),
      requested_end_date: futureDate(92),
      delivery_preference: "pickup" as const,
      first_name: "Duplicate",
      last_name: "Tester",
      email: email("duplicate"),
      phone: "7135551003",
    }

    const first = await submitQuoteRequest(payload)
    await track(first.quoteId)
    const second = await submitQuoteRequest(payload)

    expect(second.quoteId).toBe(first.quoteId)
    expect(second.quoteNumber).toBe(first.quoteNumber)
  })
})

describe("submitQuoteRequest — sale and custom build", () => {
  it("prices a sale quote from the trailer's sale price", async () => {
    const result = await submitQuoteRequest({
      quote_type: "sale",
      trailer_id: TACO_RIG,
      financing_interest: true,
      first_name: "Sale",
      last_name: "Tester",
      email: email("sale"),
      phone: "7135551004",
    })

    await track(result.quoteId)

    const { data: quote } = await admin
      .from("quotes")
      .select("quote_type, total, metadata, quote_items(*)")
      .eq("id", result.quoteId)
      .single()

    if (!quote) throw new Error("Quote row not found.")

    expect(quote.quote_type).toBe("sale")
    expect(Number(quote.total)).toBe(68500)
    expect(quote.metadata).toMatchObject({ financing_interest: true })
    expect(quote.quote_items).toHaveLength(1)
  })

  it("records a custom build with no computed price", async () => {
    const result = await submitQuoteRequest({
      quote_type: "custom_build",
      desired_size: "22 ft",
      business_type: "Wood-fired pizza",
      required_equipment: "Pizza oven, prep fridge",
      estimated_budget: "$90,000",
      first_name: "Custom",
      last_name: "Tester",
      email: email("custom"),
      phone: "7135551005",
    })

    await track(result.quoteId)

    const { data: quote } = await admin
      .from("quotes")
      .select("quote_type, total, customer_message, metadata, leads(lead_type)")
      .eq("id", result.quoteId)
      .single()

    if (!quote) throw new Error("Quote row not found.")

    expect(quote.quote_type).toBe("custom_build")
    // Custom builds are quoted by hand — no automatic total.
    expect(Number(quote.total)).toBe(0)
    expect(quote.customer_message).toContain("22 ft")
    expect(quote.metadata).toMatchObject({ desired_size: "22 ft" })
    expect(quote.leads?.lead_type).toBe("custom_build")
  })
})

describe("customer matching and lead dedupe", () => {
  it("matches a seeded customer by differently formatted email", async () => {
    const customerId = await findMatchingCustomer({
      firstName: "Maria",
      lastName: "Gonzalez",
      email: "  MARIA.GONZALEZ@example.COM ",
    })
    expect(customerId).toBe("c0000000-0000-0000-0000-000000000001")
  })

  it("matches a seeded customer by differently formatted phone", async () => {
    const customerId = await findMatchingCustomer({
      firstName: "Aisha",
      lastName: "Thompson",
      email: "someone-else@example.test",
      phone: "281.555.0133",
    })
    expect(customerId).toBe("c0000000-0000-0000-0000-000000000003")
  })

  it("returns null when nobody matches", async () => {
    const customerId = await findMatchingCustomer({
      firstName: "Nobody",
      lastName: "Here",
      email: email("nomatch"),
      phone: "9999999999",
    })
    expect(customerId).toBeNull()
  })

  it("links a new quote to the matched existing customer", async () => {
    const result = await submitQuoteRequest({
      quote_type: "rental",
      trailer_id: WORKHORSE,
      requested_start_date: futureDate(120),
      requested_end_date: futureDate(121),
      delivery_preference: "pickup",
      first_name: "Maria",
      last_name: "Gonzalez",
      // Same person as the seeded customer, typed with different casing.
      email: "Maria.Gonzalez@Example.com",
      phone: "7135550111",
    })

    await track(result.quoteId)

    const { data: quote } = await admin
      .from("quotes")
      .select("customer_id")
      .eq("id", result.quoteId)
      .single()

    if (!quote) throw new Error("Quote row not found.")

    expect(quote.customer_id).toBe("c0000000-0000-0000-0000-000000000001")
  })

  it("reuses a recent open lead of the same type", async () => {
    const contact = {
      firstName: "Reuse",
      lastName: "Tester",
      email: email("reuse"),
      phone: "7135551006",
    }

    const first = await createOrReuseLead({ contact, leadType: "general" })
    createdLeadIds.push(first.leadId)
    const second = await createOrReuseLead({ contact, leadType: "general" })

    expect(first.reused).toBe(false)
    expect(second.reused).toBe(true)
    expect(second.leadId).toBe(first.leadId)
  })

  it("creates a separate lead for a different inquiry type", async () => {
    const contact = {
      firstName: "Separate",
      lastName: "Tester",
      email: email("separate"),
      phone: "7135551007",
    }

    const rental = await createOrReuseLead({ contact, leadType: "rental" })
    const custom = await createOrReuseLead({ contact, leadType: "custom_build" })
    createdLeadIds.push(rental.leadId, custom.leadId)

    expect(custom.leadId).not.toBe(rental.leadId)
  })
})
