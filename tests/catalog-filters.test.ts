import { describe, expect, it } from "vitest"

import { parseCatalogFilters } from "@/lib/db/catalog"
import { enumParam, pageRange, parsePageParams, totalPages } from "@/lib/db/pagination"

describe("parseCatalogFilters", () => {
  it("returns an empty filter set for no params", () => {
    const filters = parseCatalogFilters({})
    expect(filters.categoryId).toBeUndefined()
    expect(filters.locationId).toBeUndefined()
    expect(filters.manufacturer).toBeUndefined()
    expect(filters.minPrice).toBeUndefined()
    expect(filters.sort).toBeUndefined()
    expect(filters.featured).toBe(false)
  })

  it("reads category, location and manufacturer", () => {
    const filters = parseCatalogFilters({
      category: "b0000000-0000-0000-0000-000000000001",
      location: "b0000000-0000-0000-0000-000000000002",
      manufacturer: "Cargo Craft",
    })
    expect(filters.categoryId).toBe("b0000000-0000-0000-0000-000000000001")
    expect(filters.locationId).toBe("b0000000-0000-0000-0000-000000000002")
    expect(filters.manufacturer).toBe("Cargo Craft")
  })

  it("ignores a category or location that is not an id", () => {
    // These filter uuid columns; passing a slug or junk through would reach
    // Postgres as a type error and blank the catalogue.
    for (const value of [
      "food-trailer",
      "not-a-uuid",
      "1; drop table trailers",
      "b0000000-0000-0000-0000-00000000000",
      "",
    ]) {
      const filters = parseCatalogFilters({ category: value, location: value })
      expect(filters.categoryId).toBeUndefined()
      expect(filters.locationId).toBeUndefined()
    }
  })

  it("accepts an id in either case", () => {
    const upper = "B0000000-0000-0000-0000-00000000000A"
    expect(parseCatalogFilters({ category: upper }).categoryId).toBe(upper)
  })

  it("parses numeric price and size bounds", () => {
    const filters = parseCatalogFilters({
      min_price: "150",
      max_price: "400",
      min_length: "16",
    })
    expect(filters.minPrice).toBe(150)
    expect(filters.maxPrice).toBe(400)
    expect(filters.minLength).toBe(16)
  })

  it("accepts a zero minimum price", () => {
    expect(parseCatalogFilters({ min_price: "0" }).minPrice).toBe(0)
  })

  it("drops non-numeric and negative price values", () => {
    const filters = parseCatalogFilters({
      min_price: "abc",
      max_price: "-50",
    })
    expect(filters.minPrice).toBeUndefined()
    expect(filters.maxPrice).toBeUndefined()
  })

  it("treats an empty string as no filter", () => {
    expect(parseCatalogFilters({ min_price: "" }).minPrice).toBeUndefined()
  })

  it("only sets featured when explicitly true", () => {
    expect(parseCatalogFilters({ featured: "true" }).featured).toBe(true)
    expect(parseCatalogFilters({ featured: "false" }).featured).toBe(false)
    expect(parseCatalogFilters({ featured: "yes" }).featured).toBe(false)
  })

  it("accepts every supported sort value", () => {
    for (const sort of [
      "featured",
      "price_asc",
      "price_desc",
      "size_asc",
      "size_desc",
      "newest",
      "name",
    ] as const) {
      expect(parseCatalogFilters({ sort }).sort).toBe(sort)
    }
  })

  it("ignores an unrecognised sort value rather than passing it to the database", () => {
    expect(parseCatalogFilters({ sort: "'; drop table trailers" }).sort).toBeUndefined()
    expect(parseCatalogFilters({ sort: "random" }).sort).toBeUndefined()
  })

  it("takes the first value when a param is repeated", () => {
    const first = "b0000000-0000-0000-0000-000000000001"
    const second = "b0000000-0000-0000-0000-000000000002"
    expect(parseCatalogFilters({ category: [first, second] }).categoryId).toBe(
      first
    )
  })

  it("carries the requested date range through", () => {
    const filters = parseCatalogFilters({ start: "2026-09-01", end: "2026-09-05" })
    expect(filters.startDate).toBe("2026-09-01")
    expect(filters.endDate).toBe("2026-09-05")
  })
})

describe("pagination", () => {
  it("defaults to page 1", () => {
    expect(parsePageParams({}).page).toBe(1)
  })

  it("clamps invalid, zero and negative pages to 1", () => {
    expect(parsePageParams({ page: "0" }).page).toBe(1)
    expect(parsePageParams({ page: "-3" }).page).toBe(1)
    expect(parsePageParams({ page: "abc" }).page).toBe(1)
  })

  it("computes the correct database range for a page", () => {
    expect(pageRange({ page: 1, pageSize: 20 })).toEqual([0, 19])
    expect(pageRange({ page: 2, pageSize: 20 })).toEqual([20, 39])
    expect(pageRange({ page: 3, pageSize: 12 })).toEqual([24, 35])
  })

  it("computes page counts, never returning zero pages", () => {
    expect(totalPages(0, 20)).toBe(1)
    expect(totalPages(null, 20)).toBe(1)
    expect(totalPages(20, 20)).toBe(1)
    expect(totalPages(21, 20)).toBe(2)
    expect(totalPages(41, 20)).toBe(3)
  })
})

describe("enumParam", () => {
  const allowed = ["available", "rented"] as const

  it("passes through an allowed value", () => {
    expect(enumParam("available", allowed)).toBe("available")
  })

  it("rejects anything outside the allow-list", () => {
    expect(enumParam("bogus", allowed)).toBeUndefined()
    expect(enumParam(undefined, allowed)).toBeUndefined()
    expect(enumParam("", allowed)).toBeUndefined()
  })
})
