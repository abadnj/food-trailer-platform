import { describe, expect, it } from "vitest"

import { rangesOverlap } from "@/lib/availability/overlap"

const range = (start: string, end: string) => ({
  start: new Date(start),
  end: new Date(end),
})

describe("rangesOverlap", () => {
  it("detects a fully contained range", () => {
    const booking = range("2026-06-01T00:00:00Z", "2026-06-10T00:00:00Z")
    const request = range("2026-06-03T00:00:00Z", "2026-06-05T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(true)
  })

  it("detects a request that swallows the booking", () => {
    const booking = range("2026-06-03T00:00:00Z", "2026-06-05T00:00:00Z")
    const request = range("2026-06-01T00:00:00Z", "2026-06-10T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(true)
  })

  it("detects overlap at the start edge", () => {
    const booking = range("2026-06-05T00:00:00Z", "2026-06-10T00:00:00Z")
    const request = range("2026-06-01T00:00:00Z", "2026-06-06T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(true)
  })

  it("detects overlap at the end edge", () => {
    const booking = range("2026-06-01T00:00:00Z", "2026-06-06T00:00:00Z")
    const request = range("2026-06-05T00:00:00Z", "2026-06-10T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(true)
  })

  it("allows a request that starts exactly when a booking ends", () => {
    const booking = range("2026-06-01T00:00:00Z", "2026-06-05T00:00:00Z")
    const request = range("2026-06-05T00:00:00Z", "2026-06-10T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(false)
  })

  it("allows a request that ends exactly when a booking starts", () => {
    const booking = range("2026-06-05T00:00:00Z", "2026-06-10T00:00:00Z")
    const request = range("2026-06-01T00:00:00Z", "2026-06-05T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(false)
  })

  it("allows non-adjacent ranges", () => {
    const booking = range("2026-06-01T00:00:00Z", "2026-06-05T00:00:00Z")
    const request = range("2026-07-01T00:00:00Z", "2026-07-05T00:00:00Z")
    expect(rangesOverlap(booking, request)).toBe(false)
  })

  it("is symmetric", () => {
    const a = range("2026-06-01T00:00:00Z", "2026-06-10T00:00:00Z")
    const b = range("2026-06-08T00:00:00Z", "2026-06-15T00:00:00Z")
    expect(rangesOverlap(a, b)).toBe(rangesOverlap(b, a))
  })
})
