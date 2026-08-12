/**
 * Integration tests for the public-facing behaviour that visitors depend on:
 * the availability checker and the contact form.
 *
 * These run against the local Supabase stack so they exercise the real
 * database function, RLS policies and pricing engine rather than mocks.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"

vi.mock("@/lib/supabase/server", async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin")
  return { createClient: async () => createAdminClient() }
})

const { checkAvailability } = await import(
  "@/app/(public)/rentals/[slug]/actions"
)
const { submitContactForm } = await import("@/app/(public)/contact/actions")

const admin = createAdminClient()

const WORKHORSE = "a0000000-0000-0000-0000-000000000001"
// Seeded as rented for the next ~20 days.
const BIG_TEX = "a0000000-0000-0000-0000-000000000002"

function futureDate(daysFromNow: number): string {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

function form(values: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

const createdLeadIds: string[] = []

beforeAll(async () => {
  const { error } = await admin.from("trailers").select("id").limit(1)
  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }
})

afterAll(async () => {
  if (createdLeadIds.length) {
    await admin.from("leads").delete().in("id", createdLeadIds)
  }
})

describe("availability checker", () => {
  it("reports a free trailer as available and returns a labelled estimate", async () => {
    const result = await checkAvailability(
      {},
      form({
        trailer_id: WORKHORSE,
        start_date: futureDate(200),
        end_date: futureDate(203),
      })
    )

    expect(result.error).toBeUndefined()
    expect(result.result?.available).toBe(true)
    expect(result.result?.rentalDays).toBe(4)
    // The estimate is produced server-side and must be internally consistent.
    expect(result.result!.total).toBeCloseTo(
      result.result!.subtotal +
        result.result!.fees.reduce((sum, fee) => sum + fee.amount, 0) +
        result.result!.depositAmount,
      2
    )
  })

  it("reports a booked trailer as unavailable without revealing why", async () => {
    const result = await checkAvailability(
      {},
      form({
        trailer_id: BIG_TEX,
        start_date: futureDate(1),
        end_date: futureDate(3),
      })
    )

    expect(result.result?.available).toBe(false)
    // Nothing in the response may leak the internal block type or reason.
    const serialized = JSON.stringify(result).toLowerCase()
    for (const leak of [
      "confirmed_rental",
      "maintenance",
      "internal_hold",
      "reservation",
      "pho wheels",
    ]) {
      expect(serialized).not.toContain(leak)
    }
  })

  it("echoes the submitted dates back so the form keeps them", async () => {
    const start = futureDate(210)
    const end = futureDate(213)
    const result = await checkAvailability(
      {},
      form({ trailer_id: WORKHORSE, start_date: start, end_date: end })
    )

    expect(result.submitted).toEqual({ startDate: start, endDate: end })
  })

  it("rejects an end date before the start date", async () => {
    const result = await checkAvailability(
      {},
      form({
        trailer_id: WORKHORSE,
        start_date: futureDate(20),
        end_date: futureDate(10),
      })
    )

    expect(result.error).toBeTruthy()
    expect(result.result).toBeUndefined()
  })

  it("rejects a start date in the past even though the input has a min attribute", async () => {
    const result = await checkAvailability(
      {},
      form({
        trailer_id: WORKHORSE,
        start_date: futureDate(-10),
        end_date: futureDate(-8),
      })
    )

    expect(result.error).toBeTruthy()
    expect(result.result).toBeUndefined()
  })

  it("enforces the trailer's minimum rental duration", async () => {
    // The Workhorse is seeded with a 2-day minimum.
    const day = futureDate(220)
    const result = await checkAvailability(
      {},
      form({ trailer_id: WORKHORSE, start_date: day, end_date: day })
    )

    expect(result.error).toMatch(/minimum/i)
    expect(result.result).toBeUndefined()
  })

  it("rejects a malformed trailer id", async () => {
    const result = await checkAvailability(
      {},
      form({
        trailer_id: "not-a-uuid",
        start_date: futureDate(30),
        end_date: futureDate(32),
      })
    )

    expect(result.error).toBeTruthy()
  })

  it("refuses to price a trailer that isn't publicly rentable", async () => {
    // The retired unit is not website_visible and not rental_enabled.
    const { data: retired } = await admin
      .from("trailers")
      .select("id")
      .eq("slug", "retired-12ft-unit")
      .single()

    const result = await checkAvailability(
      {},
      form({
        trailer_id: retired!.id,
        start_date: futureDate(30),
        end_date: futureDate(32),
      })
    )

    expect(result.error).toBeTruthy()
    expect(result.result).toBeUndefined()
  })
})

describe("contact form", () => {
  async function trackLeadByEmail(email: string) {
    const { data } = await admin
      .from("leads")
      .select("id")
      .eq("normalized_email", email.toLowerCase())
    for (const row of data ?? []) createdLeadIds.push(row.id)
    return data ?? []
  }

  it("creates a lead and stores marketing attribution", async () => {
    const email = `contact-attrib-${Date.now()}@example.test`

    const result = await submitContactForm(
      {},
      form({
        name: "Dana Whitfield",
        company: "Whitfield Events",
        email,
        phone: "(713) 555-0421",
        inquiry_type: "rental",
        message: "Do you have a 20ft unit free in October?",
        utm_source: "facebook",
        utm_medium: "cpc",
        utm_campaign: "october-festivals",
        landing_page: "/rentals",
      })
    )

    expect(result.success).toBe(true)
    await trackLeadByEmail(email)

    const { data: lead } = await admin
      .from("leads")
      .select(
        "first_name, last_name, company_name, lead_type, lead_source, campaign, medium, landing_page, message, status, normalized_phone"
      )
      .eq("normalized_email", email.toLowerCase())
      .single()

    if (!lead) throw new Error("Lead row not found.")

    expect(lead.first_name).toBe("Dana")
    expect(lead.last_name).toBe("Whitfield")
    expect(lead.company_name).toBe("Whitfield Events")
    expect(lead.lead_type).toBe("rental")
    expect(lead.lead_source).toBe("facebook")
    expect(lead.campaign).toBe("october-festivals")
    expect(lead.medium).toBe("cpc")
    expect(lead.landing_page).toBe("/rentals")
    expect(lead.status).toBe("new")
    // Phone is normalized to digits for duplicate detection.
    expect(lead.normalized_phone).toBe("7135550421")
  })

  it("rejects a submission with the honeypot filled and writes nothing", async () => {
    const email = `contact-bot-${Date.now()}@example.test`

    const result = await submitContactForm(
      {},
      form({
        name: "Bot Submission",
        email,
        message: "Buy cheap things",
        inquiry_type: "general",
        website: "http://spam.example.com",
      })
    )

    expect(result.success).toBeUndefined()
    expect(result.error).toBeTruthy()

    const { data } = await admin
      .from("leads")
      .select("id")
      .eq("normalized_email", email.toLowerCase())
    expect(data ?? []).toHaveLength(0)
  })

  it("rejects an invalid email and an empty message", async () => {
    const bad = await submitContactForm(
      {},
      form({ name: "Test", email: "nope", message: "Hello", inquiry_type: "general" })
    )
    expect(bad.error).toBeTruthy()

    const empty = await submitContactForm(
      {},
      form({
        name: "Test",
        email: `contact-empty-${Date.now()}@example.test`,
        message: "",
        inquiry_type: "general",
      })
    )
    expect(empty.error).toBeTruthy()
  })

  it("links the lead to an existing customer when the email matches", async () => {
    const result = await submitContactForm(
      {},
      form({
        name: "Maria Gonzalez",
        // Same person as the seeded customer, typed with different casing.
        email: "MARIA.GONZALEZ@example.com",
        phone: "7135550111",
        inquiry_type: "rental",
        message: "Following up on my last rental.",
      })
    )

    expect(result.success).toBe(true)
    await trackLeadByEmail("maria.gonzalez@example.com")

    const { data: lead } = await admin
      .from("leads")
      .select("customer_id")
      .eq("normalized_email", "maria.gonzalez@example.com")
      .order("created_at", { ascending: false })
      .limit(1)
      .single()

    if (!lead) throw new Error("Lead row not found.")

    expect(lead.customer_id).toBe("c0000000-0000-0000-0000-000000000001")
  })
})
