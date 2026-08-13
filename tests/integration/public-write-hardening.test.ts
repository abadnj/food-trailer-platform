/**
 * The public quote and contact actions run with the service role so anonymous
 * visitors can be recorded as leads. That makes them the widest-open write path
 * in the system, so they get their own hardening tests: an anonymous caller
 * must not be able to attach a quote to inventory that isn't publicly offered.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"

vi.mock("@/lib/supabase/server", async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin")
  return { createClient: async () => createAdminClient() }
})

const { submitQuoteRequest } = await import("@/lib/quotes/submit")

const admin = createAdminClient()
const stamp = process.hrtime.bigint().toString().slice(-9)

const createdQuoteIds: string[] = []
const createdLeadIds: string[] = []

/** Seeded unit that is retired: not visible, not rentable, not for sale. */
let hiddenTrailerId: string
let publicRentalId: string

function futureDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

async function track(quoteId: string) {
  createdQuoteIds.push(quoteId)
  const { data } = await admin
    .from("quotes")
    .select("lead_id")
    .eq("id", quoteId)
    .maybeSingle()
  if (data?.lead_id) createdLeadIds.push(data.lead_id)
}

beforeAll(async () => {
  const { data: hidden, error } = await admin
    .from("trailers")
    .select("id, website_visible, rental_enabled, sale_enabled")
    .eq("slug", "retired-12ft-unit")
    .single()

  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }

  // Guard the fixture's assumptions so this test can't silently go vacuous.
  expect(hidden.website_visible).toBe(false)
  expect(hidden.rental_enabled).toBe(false)
  expect(hidden.sale_enabled).toBe(false)
  hiddenTrailerId = hidden.id

  const { data: rental } = await admin
    .from("trailers")
    .select("id")
    .eq("slug", "the-workhorse-16ft-food-trailer")
    .single()
  publicRentalId = rental!.id
}, 30_000)

afterAll(async () => {
  if (createdQuoteIds.length) {
    await admin.from("quotes").delete().in("id", createdQuoteIds)
  }
  if (createdLeadIds.length) {
    await admin.from("leads").delete().in("id", createdLeadIds)
  }
})

const contact = (label: string) => ({
  first_name: "Probe",
  last_name: label,
  email: `probe-${label}-${stamp}@example.test`,
  phone: "7135559999",
})

describe("public quote submission rejects non-public inventory", () => {
  it("refuses a rental request for a trailer that is not publicly rentable", async () => {
    await expect(
      submitQuoteRequest({
        quote_type: "rental",
        trailer_id: hiddenTrailerId,
        requested_start_date: futureDate(30),
        requested_end_date: futureDate(33),
        delivery_preference: "pickup",
        ...contact("hiddenrental"),
      })
    ).rejects.toThrow()

    // Nothing may be persisted against the hidden trailer.
    const { data } = await admin
      .from("quotes")
      .select("id")
      .eq("trailer_id", hiddenTrailerId)
    expect(data ?? []).toHaveLength(0)
  })

  it("refuses a purchase request for a trailer that is not for sale", async () => {
    await expect(
      submitQuoteRequest({
        quote_type: "sale",
        trailer_id: hiddenTrailerId,
        financing_interest: false,
        ...contact("hiddensale"),
      })
    ).rejects.toThrow()

    const { data } = await admin
      .from("quotes")
      .select("id")
      .eq("trailer_id", hiddenTrailerId)
    expect(data ?? []).toHaveLength(0)
  })

  it("refuses a rental request for a trailer id that does not exist", async () => {
    await expect(
      submitQuoteRequest({
        quote_type: "rental",
        trailer_id: "00000000-0000-0000-0000-0000000000ff",
        requested_start_date: futureDate(30),
        requested_end_date: futureDate(33),
        delivery_preference: "pickup",
        ...contact("missing"),
      })
    ).rejects.toThrow()
  })

  it("still accepts a legitimate rental request", async () => {
    const result = await submitQuoteRequest({
      quote_type: "rental",
      trailer_id: publicRentalId,
      requested_start_date: futureDate(150),
      requested_end_date: futureDate(153),
      delivery_preference: "pickup",
      ...contact("valid"),
    })

    await track(result.quoteId)
    expect(result.quoteNumber).toMatch(/^Q-\d{4}-\d{6}$/)

    const { data: quote } = await admin
      .from("quotes")
      .select("trailer_id, total")
      .eq("id", result.quoteId)
      .single()

    expect(quote!.trailer_id).toBe(publicRentalId)
    expect(Number(quote!.total)).toBeGreaterThan(0)
  })

  it("still accepts custom build and general enquiries with no trailer", async () => {
    const custom = await submitQuoteRequest({
      quote_type: "custom_build",
      desired_size: "22 ft",
      business_type: "Pizza",
      ...contact("custom"),
    })
    await track(custom.quoteId)

    const general = await submitQuoteRequest({
      quote_type: "general",
      message: "Do you rent generators separately?",
      ...contact("general"),
    })
    await track(general.quoteId)

    expect(custom.quoteNumber).toBeTruthy()
    expect(general.quoteNumber).toBeTruthy()
  })
})
