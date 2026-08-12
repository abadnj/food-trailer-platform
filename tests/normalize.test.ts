import { describe, expect, it } from "vitest"

import { normalizeEmail, normalizePhone } from "@/lib/utils/normalize"

describe("normalizeEmail", () => {
  it("lowercases and trims", () => {
    expect(normalizeEmail("  Maria.Gonzalez@Example.COM ")).toBe(
      "maria.gonzalez@example.com"
    )
  })

  it("returns null for empty and whitespace-only input", () => {
    expect(normalizeEmail("")).toBeNull()
    expect(normalizeEmail("   ")).toBeNull()
    expect(normalizeEmail(null)).toBeNull()
    expect(normalizeEmail(undefined)).toBeNull()
  })

  it("treats differently cased addresses as the same customer", () => {
    expect(normalizeEmail("JAMES@carterbbq.com")).toBe(
      normalizeEmail("james@CarterBBQ.com")
    )
  })
})

describe("normalizePhone", () => {
  it("strips formatting to digits only", () => {
    expect(normalizePhone("(713) 555-0100")).toBe("7135550100")
    expect(normalizePhone("713.555.0100")).toBe("7135550100")
    expect(normalizePhone("713 555 0100")).toBe("7135550100")
  })

  it("keeps country code digits", () => {
    expect(normalizePhone("+1 (713) 555-0100")).toBe("17135550100")
  })

  it("matches the same number written different ways", () => {
    expect(normalizePhone("(281) 555-0133")).toBe(normalizePhone("281-555-0133"))
  })

  it("returns null when there are no digits", () => {
    expect(normalizePhone("")).toBeNull()
    expect(normalizePhone("n/a")).toBeNull()
    expect(normalizePhone(null)).toBeNull()
  })
})
