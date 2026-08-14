/**
 * Delivery and mileage pricing, as pure functions.
 *
 * These assertions pin down the *documented* model so it cannot drift silently:
 * zone selection, rate specificity, round-trip mileage, and the minimum floor.
 */
import { describe, expect, it } from "vitest"

import {
  calculateDeliveryQuote,
  findDeliveryZone,
  findMileageRate,
  pickupQuote,
  type DeliveryZone,
  type MileageRate,
} from "@/lib/pricing/delivery"

const zone = (over: Partial<DeliveryZone> = {}): DeliveryZone => ({
  id: "z1",
  name: "Local",
  radiusFrom: 0,
  radiusTo: 25,
  flatFee: 75,
  perMileFee: 0,
  minimumFee: 0,
  isActive: true,
  ...over,
})

const rate = (over: Partial<MileageRate> = {}): MileageRate => ({
  id: "r1",
  locationId: null,
  trailerCategoryId: null,
  ratePerMile: 2.5,
  minimumCharge: 0,
  effectiveFrom: "2026-01-01",
  effectiveTo: null,
  isActive: true,
  ...over,
})

describe("pickup", () => {
  it("charges nothing and says so", () => {
    const quote = pickupQuote()
    expect(quote.total).toBe(0)
    expect(quote.chargedMiles).toBe(0)
    expect(quote.description).toContain("no delivery charge")
  })
})

describe("zone selection", () => {
  const zones = [
    zone({ id: "near", radiusFrom: 0, radiusTo: 25, flatFee: 75 }),
    zone({ id: "mid", radiusFrom: 25, radiusTo: 60, flatFee: 150 }),
    zone({ id: "far", radiusFrom: 60, radiusTo: 150, flatFee: 300 }),
  ]

  it("picks the band containing the distance", () => {
    expect(findDeliveryZone(zones, 10)?.id).toBe("near")
    expect(findDeliveryZone(zones, 40)?.id).toBe("mid")
    expect(findDeliveryZone(zones, 100)?.id).toBe("far")
  })

  it("returns null beyond every configured band", () => {
    expect(findDeliveryZone(zones, 500)).toBeNull()
  })

  it("ignores inactive zones", () => {
    expect(findDeliveryZone([zone({ isActive: false })], 5)).toBeNull()
  })

  it("prefers the narrowest band when configuration overlaps", () => {
    const overlapping = [
      zone({ id: "wide", radiusFrom: 0, radiusTo: 100 }),
      zone({ id: "tight", radiusFrom: 0, radiusTo: 10 }),
    ]
    expect(findDeliveryZone(overlapping, 5)?.id).toBe("tight")
  })
})

describe("mileage rate specificity", () => {
  const ctx = {
    locationId: "loc-1",
    trailerCategoryId: "cat-1",
    onDate: "2026-06-01",
  }

  it("prefers a category rate over a location rate over the default", () => {
    const rates = [
      rate({ id: "default" }),
      rate({ id: "byLocation", locationId: "loc-1" }),
      rate({ id: "byCategory", trailerCategoryId: "cat-1" }),
    ]
    expect(findMileageRate(rates, ctx)?.id).toBe("byCategory")
    expect(
      findMileageRate(rates.filter((r) => r.id !== "byCategory"), ctx)?.id
    ).toBe("byLocation")
    expect(findMileageRate([rate({ id: "default" })], ctx)?.id).toBe("default")
  })

  it("ignores rates for another location or category", () => {
    const rates = [
      rate({ id: "other-loc", locationId: "loc-2" }),
      rate({ id: "other-cat", trailerCategoryId: "cat-2" }),
    ]
    expect(findMileageRate(rates, ctx)).toBeNull()
  })

  it("respects the effective window", () => {
    expect(
      findMileageRate([rate({ effectiveFrom: "2027-01-01" })], ctx)
    ).toBeNull()
    expect(
      findMileageRate([rate({ effectiveTo: "2026-01-31" })], ctx)
    ).toBeNull()
    expect(
      findMileageRate(
        [rate({ effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" })],
        ctx
      )
    ).not.toBeNull()
  })

  it("ignores inactive rates", () => {
    expect(findMileageRate([rate({ isActive: false })], ctx)).toBeNull()
  })
})

describe("delivery charge", () => {
  it("charges the zone flat fee when there is no per-mile component", () => {
    const quote = calculateDeliveryQuote({
      miles: 10,
      zone: zone({ flatFee: 75, perMileFee: 0 }),
      mileageRate: null,
      roundTrip: false,
    })
    expect(quote.total).toBe(75)
    expect(quote.mileageAmount).toBe(0)
  })

  it("adds per-mile on top of the flat fee", () => {
    const quote = calculateDeliveryQuote({
      miles: 20,
      zone: zone({ flatFee: 50, perMileFee: 2 }),
      mileageRate: null,
      roundTrip: false,
    })
    expect(quote.chargedMiles).toBe(20)
    expect(quote.mileageAmount).toBe(40)
    expect(quote.total).toBe(90)
  })

  it("doubles the miles for a round trip, not the flat fee", () => {
    const quote = calculateDeliveryQuote({
      miles: 20,
      zone: zone({ flatFee: 50, perMileFee: 2 }),
      mileageRate: null,
      roundTrip: true,
    })
    expect(quote.chargedMiles).toBe(40)
    expect(quote.mileageAmount).toBe(80)
    expect(quote.total).toBe(130)
    expect(quote.description).toContain("round trip")
  })

  it("uses the zone per-mile rate in preference to the mileage table", () => {
    const quote = calculateDeliveryQuote({
      miles: 10,
      zone: zone({ flatFee: 0, perMileFee: 3 }),
      mileageRate: rate({ ratePerMile: 99 }),
      roundTrip: false,
    })
    expect(quote.perMileFee).toBe(3)
    expect(quote.total).toBe(30)
  })

  it("falls back to the mileage table when the zone has no per-mile rate", () => {
    const quote = calculateDeliveryQuote({
      miles: 10,
      zone: zone({ flatFee: 0, perMileFee: 0 }),
      mileageRate: rate({ ratePerMile: 4 }),
      roundTrip: false,
    })
    expect(quote.perMileFee).toBe(4)
    expect(quote.total).toBe(40)
  })

  it("raises a small charge to the zone minimum", () => {
    const quote = calculateDeliveryQuote({
      miles: 1,
      zone: zone({ flatFee: 0, perMileFee: 2, minimumFee: 60 }),
      mileageRate: null,
      roundTrip: false,
    })
    expect(quote.minimumApplied).toBe(true)
    expect(quote.total).toBe(60)
    expect(quote.description).toContain("minimum")
  })

  it("does not apply the minimum once the charge exceeds it", () => {
    const quote = calculateDeliveryQuote({
      miles: 50,
      zone: zone({ flatFee: 0, perMileFee: 2, minimumFee: 60 }),
      mileageRate: null,
      roundTrip: false,
    })
    expect(quote.minimumApplied).toBe(false)
    expect(quote.total).toBe(100)
  })

  it("honours a mileage-table minimum as well as the zone's", () => {
    const quote = calculateDeliveryQuote({
      miles: 1,
      zone: zone({ flatFee: 0, perMileFee: 1, minimumFee: 10 }),
      mileageRate: rate({ ratePerMile: 1, minimumCharge: 45 }),
      roundTrip: false,
    })
    expect(quote.total).toBe(45)
  })

  it("treats a negative distance as zero rather than crediting the customer", () => {
    const quote = calculateDeliveryQuote({
      miles: -100,
      zone: zone({ flatFee: 25, perMileFee: 5 }),
      mileageRate: null,
      roundTrip: false,
    })
    expect(quote.miles).toBe(0)
    expect(quote.total).toBe(25)
  })

  it("still charges when no zone matches, using the mileage table alone", () => {
    const quote = calculateDeliveryQuote({
      miles: 200,
      zone: null,
      mileageRate: rate({ ratePerMile: 2.5 }),
      roundTrip: false,
    })
    expect(quote.zoneId).toBeNull()
    expect(quote.total).toBe(500)
  })

  it("rounds money to cents", () => {
    const quote = calculateDeliveryQuote({
      miles: 3,
      zone: zone({ flatFee: 0, perMileFee: 1.005 }),
      mileageRate: null,
      roundTrip: false,
    })
    expect(Number.isInteger(quote.total * 100)).toBe(true)
  })
})
