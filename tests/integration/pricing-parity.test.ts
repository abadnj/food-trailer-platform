/**
 * Pricing integration: real rules loaded from the database, and parity between
 * what a visitor is quoted and what an operator previews.
 *
 * The pure rule-matching maths is unit-tested in tests/pricing.test.ts; this
 * file covers the part that can silently diverge — the server loader, rule
 * scoping against real rows, and the two entry points agreeing.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"

vi.mock("@/lib/supabase/server", async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin")
  return { createClient: async () => createAdminClient() }
})

const { estimateRental } = await import("@/lib/pricing/server")
const { checkAvailability } = await import(
  "@/app/(public)/rentals/[slug]/actions"
)

const admin = createAdminClient()
const stamp = process.hrtime.bigint().toString().slice(-9)

let trailerId: string
let otherTrailerId: string
let categoryId: string
let locationId: string
const createdRuleIds: string[] = []
/** Pre-existing rules and their active state, restored in afterAll. */
let seededRuleState: { id: string; is_active: boolean }[] = []

/** Mid-week window well clear of the seeded seasonal/weekend rules. */
const START = "2027-02-01" // Monday
const END = "2027-02-03" // Wednesday → 3 days

async function ruleFor(overrides: Record<string, unknown>) {
  const { data, error } = await admin
    .from("pricing_rules")
    .insert({
      name: `Test rule ${stamp} ${Math.random().toString(36).slice(2, 7)}`,
      rule_type: "custom",
      adjustment_type: "percentage",
      adjustment_value: 10,
      priority: 50,
      stackable: false,
      is_active: true,
      ...overrides,
    })
    .select("id")
    .single()
  if (error || !data) throw new Error(`rule insert failed: ${error?.message}`)
  createdRuleIds.push(data.id)
  return data.id
}

async function clearTestRules() {
  if (createdRuleIds.length) {
    await admin.from("pricing_rules").delete().in("id", createdRuleIds)
    createdRuleIds.length = 0
  }
}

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

  const { data: category } = await admin
    .from("trailer_categories")
    .select("id")
    .eq("slug", "food-trailer")
    .single()
  categoryId = category!.id

  const mk = async (suffix: string, catId: string | null) => {
    const { data } = await admin
      .from("trailers")
      .insert({
        location_id: locationId,
        trailer_category_id: catId,
        unit_number: `PR-${suffix}-${stamp}`,
        slug: `pr-${suffix}-${stamp}`,
        name: `Pricing Fixture ${suffix}`,
        daily_rate: 100,
        weekly_rate: 600,
        monthly_rate: 2000,
        security_deposit: 500,
        cleaning_fee: 50,
        minimum_rental_days: 1,
        rental_enabled: true,
        website_visible: true,
        status: "available",
      })
      .select("id")
      .single()
    return data!.id
  }

  trailerId = await mk("main", categoryId)
  otherTrailerId = await mk("other", null)

  // Neutralise the seeded rules so each fixture measures only what it adds.
  // The exact prior state is recorded so afterAll can restore it faithfully —
  // leaving seeded rules disabled would silently skew every later suite.
  const { data: existing } = await admin
    .from("pricing_rules")
    .select("id, is_active")
  seededRuleState = (existing ?? []).map((row) => ({
    id: row.id,
    is_active: row.is_active,
  }))

  await admin
    .from("pricing_rules")
    .update({ is_active: false })
    .not("id", "is", null)
}, 40_000)

afterAll(async () => {
  await clearTestRules()
  for (const id of [trailerId, otherTrailerId]) {
    if (id) await admin.from("trailers").delete().eq("id", id)
  }
  // Restore every seeded rule to exactly the state it had before this suite.
  for (const rule of seededRuleState) {
    await admin
      .from("pricing_rules")
      .update({ is_active: rule.is_active })
      .eq("id", rule.id)
  }
})

async function estimate(id = trailerId, start = START, end = END) {
  const result = await estimateRental({ trailerId: id, startDate: start, endDate: end })
  if (!result.ok) throw new Error(`estimate failed: ${result.reason}`)
  return result.estimate
}

describe("base rate selection from real trailer rows", () => {
  it("charges the daily rate for a short rental", async () => {
    const e = await estimate()
    expect(e.rentalDays).toBe(3)
    expect(e.baseSubtotal).toBe(300)
  })

  it("uses the weekly rate once it is cheaper", async () => {
    const e = await estimate(trailerId, "2027-02-01", "2027-02-07")
    expect(e.rentalDays).toBe(7)
    expect(e.baseSubtotal).toBe(600)
  })

  it("uses the monthly rate for a 30-day rental", async () => {
    const e = await estimate(trailerId, "2027-02-01", "2027-03-02")
    expect(e.rentalDays).toBe(30)
    expect(e.baseSubtotal).toBe(2000)
  })

  it("adds the cleaning fee and refundable deposit to the total", async () => {
    const e = await estimate()
    expect(e.fees.some((f) => f.code === "cleaning" && f.amount === 50)).toBe(true)
    expect(e.depositAmount).toBe(500)
    expect(e.total).toBe(300 + 50 + 500)
  })
})

describe("rule scoping against real rows", () => {
  it("applies an unscoped active rule", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 10 })
    const e = await estimate()
    expect(e.subtotal).toBe(330)
  })

  it("ignores an inactive rule", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 50, is_active: false })
    const e = await estimate()
    expect(e.subtotal).toBe(300)
  })

  it("applies a trailer-specific rule only to that trailer", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 20, trailer_id: trailerId })

    expect((await estimate(trailerId)).subtotal).toBe(360)
    expect((await estimate(otherTrailerId)).subtotal).toBe(300)
  })

  it("applies a category-specific rule only within that category", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 20, trailer_category_id: categoryId })

    // The fixture with no category must be unaffected.
    expect((await estimate(trailerId)).subtotal).toBe(360)
    expect((await estimate(otherTrailerId)).subtotal).toBe(300)
  })

  it("applies a location-specific rule", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 20, location_id: locationId })
    expect((await estimate(trailerId)).subtotal).toBe(360)
  })

  it("respects a rule's date window", async () => {
    await clearTestRules()
    await ruleFor({
      adjustment_value: 40,
      start_date: "2027-06-01",
      end_date: "2027-06-30",
    })
    // February request, June rule: no effect.
    expect((await estimate()).subtotal).toBe(300)
    // A June request picks it up.
    expect((await estimate(trailerId, "2027-06-10", "2027-06-12")).subtotal).toBe(420)
  })

  it("respects minimum-days thresholds", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: -10, minimum_days: 7 })

    expect((await estimate()).subtotal).toBe(300) // 3 days, below threshold
    // 7 days: weekly base 600, less 10%.
    expect((await estimate(trailerId, "2027-02-01", "2027-02-07")).subtotal).toBe(540)
  })

  it("applies a fixed-amount adjustment", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_type: "fixed_amount", adjustment_value: -45 })
    expect((await estimate()).subtotal).toBe(255)
  })

  it("applies a rate override per day", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_type: "rate_override", adjustment_value: 80 })
    expect((await estimate()).subtotal).toBe(240)
  })

  it("stacks stackable rules and reports each one", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 10, stackable: true, priority: 10 })
    await ruleFor({ adjustment_value: 10, stackable: true, priority: 20 })

    const e = await estimate()
    expect(e.appliedRules).toHaveLength(2)
    expect(e.subtotal).toBe(363) // 300 * 1.1 * 1.1
  })

  it("applies only the highest-priority non-stackable rule", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 50, stackable: false, priority: 90 })
    await ruleFor({ adjustment_value: 10, stackable: false, priority: 10 })

    const e = await estimate()
    expect(e.appliedRules).toHaveLength(1)
    expect(e.subtotal).toBe(330)
  })

  it("reports a discount as a negative applied amount", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: -25 })
    const e = await estimate()
    expect(e.appliedRules[0].amount).toBeLessThan(0)
    expect(e.discountTotal).toBe(75)
  })
})

describe("public and admin see the same pricing", () => {
  it("the public availability check matches estimateRental exactly", async () => {
    await clearTestRules()
    await ruleFor({ adjustment_value: 15 })

    const direct = await estimate()

    const form = new FormData()
    form.set("trailer_id", trailerId)
    form.set("start_date", START)
    form.set("end_date", END)
    const viaPublicAction = await checkAvailability({}, form)

    expect(viaPublicAction.result).toBeDefined()
    expect(viaPublicAction.result!.subtotal).toBe(direct.subtotal)
    expect(viaPublicAction.result!.total).toBe(direct.total)
    expect(viaPublicAction.result!.depositAmount).toBe(direct.depositAmount)
  })

  it("refuses to price a trailer that is not publicly rentable", async () => {
    await admin
      .from("trailers")
      .update({ website_visible: false })
      .eq("id", otherTrailerId)

    const result = await estimateRental({
      trailerId: otherTrailerId,
      startDate: START,
      endDate: END,
    })
    expect(result.ok).toBe(false)

    await admin
      .from("trailers")
      .update({ website_visible: true })
      .eq("id", otherTrailerId)
  })

  it("refuses to price a trailer with no published rate", async () => {
    await admin.from("trailers").update({ daily_rate: null }).eq("id", otherTrailerId)

    const result = await estimateRental({
      trailerId: otherTrailerId,
      startDate: START,
      endDate: END,
    })
    expect(result.ok).toBe(false)

    await admin.from("trailers").update({ daily_rate: 100 }).eq("id", otherTrailerId)
  })
})
