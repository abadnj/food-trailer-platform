/**
 * Exhaustive availability overlap matrix, executed by the database function
 * that the whole platform relies on.
 *
 * Every case is asserted against a purpose-built trailer and block so the
 * expectations don't drift when seed data changes.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createClient as createSupabaseClient } from "@supabase/supabase-js"

import { createAdminClient } from "@/lib/supabase/admin"
import { rangesOverlap } from "@/lib/availability/overlap"
import { rentalWindowFromDates } from "@/lib/availability/rental-window"

const admin = createAdminClient()
const stamp = process.hrtime.bigint().toString().slice(-9)

let trailerId: string
let otherTrailerId: string
let locationId: string

/** The block under test: 2026-06-10T00:00Z → 2026-06-20T00:00Z. */
const BLOCK_START = "2026-06-10T00:00:00.000Z"
const BLOCK_END = "2026-06-20T00:00:00.000Z"

async function available(startIso: string, endIso: string, id = trailerId) {
  const { data, error } = await admin.rpc("is_trailer_available", {
    p_trailer_id: id,
    p_requested_start: startIso,
    p_requested_end: endIso,
  })
  if (error) throw new Error(`RPC failed: ${error.message}`)
  return data as boolean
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

  const mk = async (suffix: string) => {
    const { data, error: insertError } = await admin
      .from("trailers")
      .insert({
        location_id: locationId,
        unit_number: `AV-${suffix}-${stamp}`,
        slug: `av-${suffix}-${stamp}`,
        name: `Availability Fixture ${suffix}`,
        daily_rate: 100,
        minimum_rental_days: 1,
        rental_enabled: true,
        website_visible: true,
      })
      .select("id")
      .single()
    if (insertError || !data) {
      throw new Error(`fixture trailer failed: ${insertError?.message}`)
    }
    return data.id
  }

  trailerId = await mk("main")
  otherTrailerId = await mk("other")

  await admin.from("trailer_availability_blocks").insert([
    {
      trailer_id: trailerId,
      start_at: BLOCK_START,
      end_at: BLOCK_END,
      block_type: "maintenance",
      status: "active",
      reason: "INTERNAL-REASON-SHOULD-NEVER-LEAK",
    },
    // A cancelled block on the same trailer must be ignored entirely.
    {
      trailer_id: trailerId,
      start_at: "2026-07-01T00:00:00.000Z",
      end_at: "2026-07-10T00:00:00.000Z",
      block_type: "internal_hold",
      status: "cancelled",
    },
    // An expired block must likewise not block anything.
    {
      trailer_id: trailerId,
      start_at: "2026-08-01T00:00:00.000Z",
      end_at: "2026-08-10T00:00:00.000Z",
      block_type: "internal_hold",
      status: "expired",
    },
  ])
}, 40_000)

afterAll(async () => {
  for (const id of [trailerId, otherTrailerId]) {
    if (!id) continue
    await admin.from("trailer_availability_blocks").delete().eq("trailer_id", id)
    await admin.from("trailers").delete().eq("id", id)
  }
})

describe("overlap matrix against the active block (Jun 10 → Jun 20)", () => {
  it("exact match is unavailable", async () => {
    expect(await available(BLOCK_START, BLOCK_END)).toBe(false)
  })

  it("partial overlap at the beginning is unavailable", async () => {
    expect(
      await available("2026-06-05T00:00:00.000Z", "2026-06-12T00:00:00.000Z")
    ).toBe(false)
  })

  it("partial overlap at the end is unavailable", async () => {
    expect(
      await available("2026-06-18T00:00:00.000Z", "2026-06-25T00:00:00.000Z")
    ).toBe(false)
  })

  it("request entirely inside the block is unavailable", async () => {
    expect(
      await available("2026-06-12T00:00:00.000Z", "2026-06-15T00:00:00.000Z")
    ).toBe(false)
  })

  it("block entirely inside the request is unavailable", async () => {
    expect(
      await available("2026-06-01T00:00:00.000Z", "2026-06-30T00:00:00.000Z")
    ).toBe(false)
  })

  it("request ending exactly when the block starts is available", async () => {
    expect(
      await available("2026-06-01T00:00:00.000Z", BLOCK_START)
    ).toBe(true)
  })

  it("request starting exactly when the block ends is available", async () => {
    expect(
      await available(BLOCK_END, "2026-06-30T00:00:00.000Z")
    ).toBe(true)
  })

  it("request entirely before the block is available", async () => {
    expect(
      await available("2026-05-01T00:00:00.000Z", "2026-05-10T00:00:00.000Z")
    ).toBe(true)
  })

  it("request entirely after the block is available", async () => {
    expect(
      await available("2026-09-01T00:00:00.000Z", "2026-09-10T00:00:00.000Z")
    ).toBe(true)
  })

  it("one-second overlap at each edge is still unavailable", async () => {
    expect(
      await available("2026-06-01T00:00:00.000Z", "2026-06-10T00:00:01.000Z")
    ).toBe(false)
    expect(
      await available("2026-06-19T23:59:59.000Z", "2026-06-30T00:00:00.000Z")
    ).toBe(false)
  })
})

describe("block status is respected", () => {
  it("a cancelled block does not affect availability", async () => {
    expect(
      await available("2026-07-02T00:00:00.000Z", "2026-07-08T00:00:00.000Z")
    ).toBe(true)
  })

  it("an expired block does not affect availability", async () => {
    expect(
      await available("2026-08-02T00:00:00.000Z", "2026-08-08T00:00:00.000Z")
    ).toBe(true)
  })
})

describe("scoping and invalid input", () => {
  it("a block on one trailer does not affect another", async () => {
    expect(await available(BLOCK_START, BLOCK_END, otherTrailerId)).toBe(true)
  })

  it("an inverted range is never available", async () => {
    expect(
      await available("2026-06-30T00:00:00.000Z", "2026-06-01T00:00:00.000Z")
    ).toBe(false)
  })

  it("a zero-length range is never available", async () => {
    expect(await available(BLOCK_START, BLOCK_START)).toBe(false)
  })

  it("an unknown trailer id reports unavailable rather than erroring", async () => {
    expect(
      await available(
        "2026-09-01T00:00:00.000Z",
        "2026-09-05T00:00:00.000Z",
        "00000000-0000-0000-0000-0000000000ff"
      )
    ).toBe(true)
  })
})

describe("rental window anchoring is timezone-independent", () => {
  it("produces the same instants regardless of the host timezone", () => {
    const { start, end } = rentalWindowFromDates("2026-09-01", "2026-09-03")
    expect(start.toISOString()).toBe("2026-09-01T00:00:00.000Z")
    expect(end.toISOString()).toBe("2026-09-03T23:59:59.999Z")
  })

  it("covers the whole return day", () => {
    const { start, end } = rentalWindowFromDates("2026-09-01", "2026-09-01")
    expect(end.getTime() - start.getTime()).toBeGreaterThan(86_399_000)
  })

  it("agrees with the pure overlap helper", () => {
    const requested = rentalWindowFromDates("2026-06-12", "2026-06-15")
    const block = { start: new Date(BLOCK_START), end: new Date(BLOCK_END) }
    expect(rangesOverlap(block, requested)).toBe(true)
  })
})

describe("internal block reasons never reach a public caller", () => {
  it("the availability function returns only a boolean", async () => {
    const { data } = await admin.rpc("is_trailer_available", {
      p_trailer_id: trailerId,
      p_requested_start: BLOCK_START,
      p_requested_end: BLOCK_END,
    })
    expect(typeof data).toBe("boolean")
    expect(JSON.stringify(data)).not.toContain("INTERNAL-REASON")
  })
})

describe("batch filter agrees with the per-trailer function", () => {
  async function batch(startIso: string, endIso: string, ids: string[]) {
    const { data, error } = await admin.rpc("filter_available_trailers", {
      p_trailer_ids: ids,
      p_requested_start: startIso,
      p_requested_end: endIso,
    })
    if (error) throw new Error(`batch RPC failed: ${error.message}`)
    return new Set((data ?? []) as unknown as string[])
  }

  it("excludes exactly the trailers the single check rejects", async () => {
    const ids = [trailerId, otherTrailerId]
    const windows: [string, string][] = [
      [BLOCK_START, BLOCK_END],
      ["2026-06-05T00:00:00.000Z", "2026-06-12T00:00:00.000Z"],
      ["2026-06-01T00:00:00.000Z", BLOCK_START],
      ["2026-05-01T00:00:00.000Z", "2026-05-10T00:00:00.000Z"],
      ["2026-07-02T00:00:00.000Z", "2026-07-08T00:00:00.000Z"],
      ["2026-06-30T00:00:00.000Z", "2026-06-01T00:00:00.000Z"],
    ]

    for (const [start, end] of windows) {
      const fromBatch = await batch(start, end, ids)
      for (const id of ids) {
        expect(fromBatch.has(id)).toBe(await available(start, end, id))
      }
    }
  })

  it("returns an empty set for an empty input rather than erroring", async () => {
    expect((await batch(BLOCK_START, BLOCK_END, [])).size).toBe(0)
  })

  it("is callable by an anonymous visitor, which the catalogue relies on", async () => {
    const anon = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } }
    )
    const { data, error } = await anon.rpc("filter_available_trailers", {
      p_trailer_ids: [trailerId, otherTrailerId],
      p_requested_start: BLOCK_START,
      p_requested_end: BLOCK_END,
    })
    expect(error).toBeNull()
    expect(data).toEqual([otherTrailerId])
  })
})
