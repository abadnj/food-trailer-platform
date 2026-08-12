import { describe, expect, it } from "vitest"

import {
  calculateBaseRate,
  calculateRentalEstimate,
  rentalDayCount,
  ruleApplies,
  type PricingRule,
  type TrailerRates,
} from "@/lib/pricing"

const RATES: TrailerRates = {
  dailyRate: 275,
  weeklyRate: 1500,
  monthlyRate: 4800,
  securityDeposit: 750,
  cleaningFee: 175,
  minimumRentalDays: 2,
}

const TRAILER_ID = "a0000000-0000-0000-0000-000000000001"
const CATEGORY_ID = "cat-food"
const LOCATION_ID = "loc-main"

function rule(overrides: Partial<PricingRule>): PricingRule {
  return {
    id: "rule-1",
    name: "Test rule",
    ruleType: "custom",
    trailerId: null,
    trailerCategoryId: null,
    locationId: null,
    startDate: null,
    endDate: null,
    dayOfWeek: null,
    minimumDays: null,
    maximumDays: null,
    adjustmentType: "percentage",
    adjustmentValue: 10,
    priority: 100,
    stackable: false,
    isActive: true,
    ...overrides,
  }
}

describe("rentalDayCount", () => {
  it("counts both the start and end day", () => {
    expect(rentalDayCount("2026-06-01", "2026-06-03")).toBe(3)
  })

  it("counts a single-day rental as one day", () => {
    expect(rentalDayCount("2026-06-01", "2026-06-01")).toBe(1)
  })

  it("spans month boundaries correctly", () => {
    expect(rentalDayCount("2026-06-28", "2026-07-02")).toBe(5)
  })

  it("returns 0 when the end precedes the start", () => {
    expect(rentalDayCount("2026-06-05", "2026-06-01")).toBe(0)
  })
})

describe("calculateBaseRate", () => {
  it("uses the daily rate for short rentals", () => {
    expect(calculateBaseRate(3, RATES).amount).toBe(825)
  })

  it("uses the weekly rate for exactly one week", () => {
    expect(calculateBaseRate(7, RATES).amount).toBe(1500)
  })

  it("combines weekly and daily rates", () => {
    // 9 days = 1 week (1500) + 2 days (550)
    expect(calculateBaseRate(9, RATES).amount).toBe(2050)
  })

  it("uses the monthly rate for 30 days", () => {
    expect(calculateBaseRate(30, RATES).amount).toBe(4800)
  })

  it("combines monthly, weekly and daily rates", () => {
    // 40 days = 1 month (4800) + 1 week (1500) + 3 days (825)
    expect(calculateBaseRate(40, RATES).amount).toBe(7125)
  })

  it("never charges more than the straight daily total", () => {
    const expensiveWeekly: TrailerRates = {
      ...RATES,
      weeklyRate: 5000,
      monthlyRate: null,
    }
    expect(calculateBaseRate(7, expensiveWeekly).amount).toBe(7 * 275)
  })

  it("falls back to daily when longer rates are missing", () => {
    const dailyOnly: TrailerRates = {
      ...RATES,
      weeklyRate: null,
      monthlyRate: null,
    }
    expect(calculateBaseRate(10, dailyOnly).amount).toBe(2750)
  })

  it("returns zero for a zero-day rental", () => {
    expect(calculateBaseRate(0, RATES).amount).toBe(0)
  })
})

describe("ruleApplies", () => {
  const ctx = {
    trailerId: TRAILER_ID,
    trailerCategoryId: CATEGORY_ID,
    locationId: LOCATION_ID,
    startDate: "2026-06-01",
    endDate: "2026-06-05",
    rentalDays: 5,
  }

  it("applies an unscoped active rule", () => {
    expect(ruleApplies(rule({}), ctx)).toBe(true)
  })

  it("skips inactive rules", () => {
    expect(ruleApplies(rule({ isActive: false }), ctx)).toBe(false)
  })

  it("respects trailer scoping", () => {
    expect(ruleApplies(rule({ trailerId: TRAILER_ID }), ctx)).toBe(true)
    expect(ruleApplies(rule({ trailerId: "other-trailer" }), ctx)).toBe(false)
  })

  it("respects category scoping", () => {
    expect(ruleApplies(rule({ trailerCategoryId: CATEGORY_ID }), ctx)).toBe(true)
    expect(ruleApplies(rule({ trailerCategoryId: "other-cat" }), ctx)).toBe(false)
  })

  it("respects minimum and maximum day thresholds", () => {
    expect(ruleApplies(rule({ minimumDays: 7 }), ctx)).toBe(false)
    expect(ruleApplies(rule({ minimumDays: 3 }), ctx)).toBe(true)
    expect(ruleApplies(rule({ maximumDays: 3 }), ctx)).toBe(false)
    expect(ruleApplies(rule({ maximumDays: 10 }), ctx)).toBe(true)
  })

  it("applies only within its date window", () => {
    expect(
      ruleApplies(rule({ startDate: "2026-06-01", endDate: "2026-06-30" }), ctx)
    ).toBe(true)
    expect(
      ruleApplies(rule({ startDate: "2026-07-01", endDate: "2026-07-31" }), ctx)
    ).toBe(false)
  })

  it("applies a weekend rule when the rental touches a listed weekday", () => {
    // 2026-06-01 is a Monday; the range runs Mon–Fri, so no Sat(6)/Sun(0).
    expect(ruleApplies(rule({ dayOfWeek: [0, 6] }), ctx)).toBe(false)
    // Friday is day 5 and falls inside the range.
    expect(ruleApplies(rule({ dayOfWeek: [5] }), ctx)).toBe(true)
  })
})

describe("calculateRentalEstimate", () => {
  const base = {
    rates: RATES,
    trailerId: TRAILER_ID,
    trailerCategoryId: CATEGORY_ID,
    locationId: LOCATION_ID,
    startDate: "2026-06-01",
    endDate: "2026-06-03",
  }

  it("computes a plain rental with no rules", () => {
    const estimate = calculateRentalEstimate({ ...base, rules: [] })

    expect(estimate.rentalDays).toBe(3)
    expect(estimate.baseSubtotal).toBe(825)
    expect(estimate.subtotal).toBe(825)
    expect(estimate.feesTotal).toBe(175)
    expect(estimate.depositAmount).toBe(750)
    expect(estimate.total).toBe(1750)
  })

  it("applies a percentage surcharge", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [rule({ adjustmentType: "percentage", adjustmentValue: 10 })],
    })

    expect(estimate.subtotal).toBe(907.5)
    expect(estimate.appliedRules).toHaveLength(1)
    expect(estimate.appliedRules[0].amount).toBe(82.5)
  })

  it("applies a percentage discount and reports it", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [rule({ adjustmentType: "percentage", adjustmentValue: -10 })],
    })

    expect(estimate.subtotal).toBe(742.5)
    expect(estimate.discountTotal).toBe(82.5)
  })

  it("applies a fixed-amount adjustment", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [rule({ adjustmentType: "fixed_amount", adjustmentValue: -100 })],
    })

    expect(estimate.subtotal).toBe(725)
  })

  it("replaces the base with a rate override", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [
        rule({ id: "override", adjustmentType: "rate_override", adjustmentValue: 200 }),
      ],
    })

    // 3 days at the overridden 200/day.
    expect(estimate.subtotal).toBe(600)
  })

  it("stacks stackable rules in priority order", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [
        rule({ id: "a", adjustmentValue: 10, stackable: true, priority: 10 }),
        rule({ id: "b", adjustmentValue: 10, stackable: true, priority: 20 }),
      ],
    })

    // 825 * 1.1 = 907.5, then * 1.1 = 998.25
    expect(estimate.subtotal).toBe(998.25)
    expect(estimate.appliedRules).toHaveLength(2)
  })

  it("applies only the highest-priority non-stackable rule", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [
        rule({ id: "low", adjustmentValue: 50, stackable: false, priority: 90 }),
        rule({ id: "high", adjustmentValue: 10, stackable: false, priority: 10 }),
      ],
    })

    expect(estimate.appliedRules).toHaveLength(1)
    expect(estimate.appliedRules[0].id).toBe("high")
    expect(estimate.subtotal).toBe(907.5)
  })

  it("never produces a negative subtotal", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [rule({ adjustmentType: "fixed_amount", adjustmentValue: -5000 })],
    })

    expect(estimate.subtotal).toBe(0)
  })

  it("includes extra fees in the total", () => {
    const estimate = calculateRentalEstimate({
      ...base,
      rules: [],
      extraFees: [{ code: "delivery", name: "Delivery", amount: 100 }],
    })

    expect(estimate.feesTotal).toBe(275)
    expect(estimate.total).toBe(1850)
  })

  it("applies tax to the subtotal plus fees but not the deposit", () => {
    const estimate = calculateRentalEstimate({ ...base, rules: [], taxRate: 0.0825 })

    // (825 + 175) * 0.0825 = 82.5
    expect(estimate.taxTotal).toBe(82.5)
    expect(estimate.total).toBe(1832.5)
  })
})
