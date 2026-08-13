/**
 * Catalogue paging against the real database.
 *
 * PostgREST rejects a range that starts past the end of the result set. That is
 * reachable by ordinary navigation — a bookmarked page number, or narrowing the
 * filters while on a later page — and it used to surface as "we couldn't load
 * the fleet" rather than an empty page.
 */
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/supabase/server", async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin")
  return { createClient: async () => createAdminClient() }
})

const { queryPublicTrailers } = await import("@/lib/db/catalog")

const PAGE_SIZE = 12

describe("out-of-range pages", () => {
  it("returns an empty page with the true total, not an error", async () => {
    const first = await queryPublicTrailers(
      "rental",
      {},
      { page: 1, pageSize: PAGE_SIZE }
    )
    expect(first.error).toBe(false)
    expect(first.trailers.length).toBeGreaterThan(0)

    const beyond = await queryPublicTrailers(
      "rental",
      {},
      { page: 50, pageSize: PAGE_SIZE }
    )

    expect(beyond.error).toBe(false)
    expect(beyond.trailers).toHaveLength(0)
    // The total must survive, so the pagination control and the "N trailers"
    // line stay truthful on an overshot page.
    expect(beyond.count).toBe(first.count)
  })

  it("holds for the sales catalogue too", async () => {
    const first = await queryPublicTrailers(
      "sale",
      {},
      { page: 1, pageSize: PAGE_SIZE }
    )
    const beyond = await queryPublicTrailers(
      "sale",
      {},
      { page: 50, pageSize: PAGE_SIZE }
    )

    expect(beyond.error).toBe(false)
    expect(beyond.trailers).toHaveLength(0)
    expect(beyond.count).toBe(first.count)
  })

  it("keeps the filtered total when a filter narrows the set under the page", async () => {
    const filters = { maxPrice: 200 }
    const onFirst = await queryPublicTrailers("rental", filters, {
      page: 1,
      pageSize: PAGE_SIZE,
    })
    const onSecond = await queryPublicTrailers("rental", filters, {
      page: 2,
      pageSize: PAGE_SIZE,
    })

    expect(onFirst.error).toBe(false)
    expect(onSecond.error).toBe(false)
    expect(onSecond.count).toBe(onFirst.count)
    expect(onSecond.trailers).toHaveLength(0)
  })

  it("still reports a genuinely empty filter as zero without erroring", async () => {
    const result = await queryPublicTrailers(
      "rental",
      { maxPrice: 1 },
      { page: 1, pageSize: PAGE_SIZE }
    )
    expect(result.error).toBe(false)
    expect(result.count).toBe(0)
    expect(result.trailers).toHaveLength(0)
  })

  it("never exposes a trailer that is hidden from the website", async () => {
    const result = await queryPublicTrailers(
      "rental",
      {},
      { page: 1, pageSize: 100 }
    )
    for (const trailer of result.trailers) {
      expect(trailer.website_visible).toBe(true)
      expect(trailer.deleted_at).toBeNull()
      expect(trailer.rental_enabled).toBe(true)
    }
  })
})
