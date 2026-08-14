/**
 * The reservation engine, against the real local database.
 *
 * The concurrency cases here are the release-critical ones. They are run through
 * separate HTTP requests rather than one connection, so the parallel calls are
 * genuinely concurrent PostgREST sessions competing for the same trailer — not
 * statements serialised on a single client.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { createAdminClient } from "@/lib/supabase/admin"

const admin = createAdminClient()
const stamp = process.hrtime.bigint().toString().slice(-9)

let trailerId: string
let otherTrailerId: string
let customerId: string
let secondCustomerId: string
let locationId: string
let verifierId: string

/** Windows are far future so seed data can never interfere. */
const W = (from: string, to: string) => ({
  start: `${from}T00:00:00.000Z`,
  end: `${to}T00:00:00.000Z`,
})

async function hold(
  window: { start: string; end: string },
  opts: { trailer?: string; customer?: string; facing?: boolean } = {}
) {
  return admin
    .rpc("create_reservation_hold", {
      p_trailer_id: opts.trailer ?? trailerId,
      p_start_at: window.start,
      p_end_at: window.end,
      p_customer_id: opts.customer ?? customerId,
      p_customer_facing: opts.facing ?? true,
    })
    .single()
}

async function conflict(window: { start: string; end: string }, trailer = trailerId) {
  const { data, error } = await admin.rpc("find_booking_conflict", {
    p_trailer_id: trailer,
    p_start_at: window.start,
    p_end_at: window.end,
  })
  // Surface RPC failures instead of returning null: a null from a failed call
  // looks identical to "no conflict" and would pass an availability assertion
  // for entirely the wrong reason.
  if (error) throw new Error(`find_booking_conflict failed: ${error.message}`)
  return data
}

async function clearBookings() {
  for (const id of [trailerId, otherTrailerId]) {
    await admin.from("rentals").delete().eq("trailer_id", id)
    await admin.from("reservations").delete().eq("trailer_id", id)
    await admin.from("trailer_availability_blocks").delete().eq("trailer_id", id)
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

  const mk = async (suffix: string) => {
    const { data, error: insertError } = await admin
      .from("trailers")
      .insert({
        location_id: locationId,
        unit_number: `RES-${suffix}-${stamp}`,
        slug: `res-${suffix}-${stamp}`,
        name: `Reservation Fixture ${suffix}`,
        daily_rate: 200,
        weekly_rate: 1200,
        security_deposit: 500,
        cleaning_fee: 150,
        minimum_rental_days: 2,
        rental_enabled: true,
        website_visible: true,
        status: "available",
      })
      .select("id")
      .single()
    if (insertError || !data) {
      throw new Error(`fixture trailer failed: ${insertError?.message}`)
    }
    return data.id as string
  }

  trailerId = await mk("main")
  otherTrailerId = await mk("other")

  const mkCustomer = async (suffix: string) => {
    const { data } = await admin
      .from("customers")
      .insert({
        customer_type: "individual",
        first_name: "Res",
        last_name: suffix,
        email: `res-${suffix}-${stamp}@example.test`,
        phone: `713555${suffix.length}${stamp.slice(-4)}`,
        status: "active",
      })
      .select("id")
      .single()
    return data!.id as string
  }

  customerId = await mkCustomer("primary")
  secondCustomerId = await mkCustomer("secondary")

  // The schema refuses an approved document with no verifier recorded, so the
  // readiness fixtures need a real auth user to attribute approvals to.
  const { data: verifier, error: verifierError } =
    await admin.auth.admin.createUser({
      email: `verifier-${stamp}@example.test`,
      password: "verifier-password-1234",
      email_confirm: true,
    })
  if (verifierError || !verifier.user) {
    throw new Error(`verifier fixture failed: ${verifierError?.message}`)
  }
  verifierId = verifier.user.id
}, 60_000)

afterAll(async () => {
  await clearBookings()
  for (const id of [trailerId, otherTrailerId]) {
    if (id) await admin.from("trailers").delete().eq("id", id)
  }
  for (const id of [customerId, secondCustomerId]) {
    if (id) await admin.from("customers").delete().eq("id", id)
  }
  if (verifierId) await admin.auth.admin.deleteUser(verifierId)
})

beforeEach(async () => {
  await clearBookings()
})

describe("hold creation and validation", () => {
  it("creates a hold with a number, an expiry and an availability block", async () => {
    const { data, error } = await hold(W("2029-01-10", "2029-01-14"))

    expect(error).toBeNull()
    expect(data!.reservation_number).toMatch(/^RSV-\d{4}-\d{6}$/)
    expect(new Date(data!.hold_expires_at!).getTime()).toBeGreaterThan(Date.now())

    const { data: block } = await admin
      .from("trailer_availability_blocks")
      .select("block_type, status, related_entity_type, related_entity_id")
      .eq("id", data!.block_id!)
      .single()

    expect(block!.block_type).toBe("reservation")
    expect(block!.status).toBe("active")
    expect(block!.related_entity_type).toBe("reservation")
    expect(block!.related_entity_id).toBe(data!.reservation_id)
  })

  it("takes the hold duration from system settings", async () => {
    const { data: setting } = await admin
      .from("system_settings")
      .select("value")
      .eq("key", "reservation_hold_minutes")
      .single()
    const minutes = Number(setting!.value)

    const { data } = await hold(W("2029-01-20", "2029-01-24"))
    const heldFor =
      (new Date(data!.hold_expires_at!).getTime() - Date.now()) / 60000

    expect(heldFor).toBeGreaterThan(minutes - 2)
    expect(heldFor).toBeLessThan(minutes + 2)
  })

  it("refuses a window shorter than the trailer's minimum", async () => {
    // Fixture minimum is 2 days; ask for 1.
    const { error } = await hold(W("2029-02-01", "2029-02-02"))
    expect(error?.message).toContain("BELOW_MINIMUM_DAYS")
  })

  it("refuses an inverted range", async () => {
    const { error } = await hold({
      start: "2029-03-10T00:00:00.000Z",
      end: "2029-03-01T00:00:00.000Z",
    })
    expect(error?.message).toContain("INVALID_RANGE")
  })

  it("refuses a trailer that is not publicly offered, for a customer-facing request", async () => {
    await admin
      .from("trailers")
      .update({ website_visible: false })
      .eq("id", otherTrailerId)

    const { error } = await hold(W("2029-04-01", "2029-04-05"), {
      trailer: otherTrailerId,
    })
    expect(error?.message).toContain("TRAILER_NOT_AVAILABLE")

    // Staff may still reserve hidden inventory.
    const { error: staffError } = await hold(W("2029-04-01", "2029-04-05"), {
      trailer: otherTrailerId,
      facing: false,
    })
    expect(staffError).toBeNull()

    await admin
      .from("trailers")
      .update({ website_visible: true })
      .eq("id", otherTrailerId)
  })

  it("refuses a trailer with rentals disabled even for staff", async () => {
    await admin
      .from("trailers")
      .update({ rental_enabled: false })
      .eq("id", otherTrailerId)

    const { error } = await hold(W("2029-04-10", "2029-04-14"), {
      trailer: otherTrailerId,
      facing: false,
    })
    expect(error?.message).toContain("TRAILER_NOT_RENTABLE")

    await admin
      .from("trailers")
      .update({ rental_enabled: true })
      .eq("id", otherTrailerId)
  })
})

describe("overlap matrix against a live hold (Jan 10 -> Jan 14)", () => {
  const base = W("2029-01-10", "2029-01-14")

  beforeEach(async () => {
    const { error } = await hold(base)
    expect(error).toBeNull()
  })

  it.each([
    ["exact same window", "2029-01-10", "2029-01-14"],
    ["partial overlap at the start", "2029-01-08", "2029-01-12"],
    ["partial overlap at the end", "2029-01-12", "2029-01-18"],
    ["entirely inside", "2029-01-11", "2029-01-13"],
    ["entirely containing", "2029-01-01", "2029-01-31"],
  ])("refuses %s", async (_label, from, to) => {
    const { error } = await hold(W(from, to))
    expect(error?.message).toContain("UNAVAILABLE")
  })

  it.each([
    ["ending exactly when the hold starts", "2029-01-06", "2029-01-10"],
    ["starting exactly when the hold ends", "2029-01-14", "2029-01-18"],
    ["entirely before", "2028-12-01", "2028-12-05"],
    ["entirely after", "2029-06-01", "2029-06-05"],
  ])("allows a window %s", async (_label, from, to) => {
    const { error } = await hold(W(from, to))
    expect(error).toBeNull()
  })

  it("does not affect a different trailer", async () => {
    const { error } = await hold(base, { trailer: otherTrailerId })
    expect(error).toBeNull()
  })

  it("stops blocking once cancelled", async () => {
    await admin
      .from("reservations")
      .update({ reservation_status: "cancelled" })
      .eq("trailer_id", trailerId)
    await admin
      .from("trailer_availability_blocks")
      .update({ status: "cancelled" })
      .eq("trailer_id", trailerId)

    expect(await conflict(base)).toBeNull()
  })

  it("stops blocking the moment its expiry passes, before any sweep runs", async () => {
    await admin
      .from("reservations")
      .update({ hold_expires_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("trailer_id", trailerId)

    // Deliberately no expire_stale_reservations() call: a lapsed hold must be
    // treated as free immediately, not only after the sweep catches up.
    expect(await conflict(base)).toBeNull()
    const { error } = await hold(base)
    expect(error).toBeNull()
  })
})

describe("other block types block reservations", () => {
  it.each([
    "maintenance",
    "inspection",
    "cleaning",
    "transportation",
    "internal_hold",
    "owner_hold",
    "unavailable",
  ] as const)("a %s block prevents a hold", async (blockType) => {
    await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerId,
      start_at: "2029-05-10T00:00:00.000Z",
      end_at: "2029-05-20T00:00:00.000Z",
      block_type: blockType,
      status: "active",
      reason: "INTERNAL-REASON-MUST-NOT-LEAK",
    })

    const { error } = await hold(W("2029-05-12", "2029-05-16"))
    expect(error?.message).toContain("UNAVAILABLE")
    // The refusal must not carry the operational reason back to a customer.
    expect(error?.message).not.toContain("INTERNAL-REASON")
  })

  it("a cancelled operational block does not prevent a hold", async () => {
    await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerId,
      start_at: "2029-05-10T00:00:00.000Z",
      end_at: "2029-05-20T00:00:00.000Z",
      block_type: "maintenance",
      status: "cancelled",
    })

    const { error } = await hold(W("2029-05-12", "2029-05-16"))
    expect(error).toBeNull()
  })
})

describe("concurrency", () => {
  it("gives exactly one of eight simultaneous requests the same window", async () => {
    const window = W("2029-07-01", "2029-07-06")

    const results = await Promise.all(
      Array.from({ length: 8 }, () => hold(window))
    )

    const succeeded = results.filter((r) => !r.error)
    const failed = results.filter((r) => r.error)

    expect(succeeded).toHaveLength(1)
    expect(failed).toHaveLength(7)
    // Losers must get the availability message, not a raw constraint violation.
    for (const result of failed) {
      expect(result.error!.message).toContain("UNAVAILABLE")
    }

    // Confirm against the database rather than trusting the return values.
    const { count: reservationCount } = await admin
      .from("reservations")
      .select("id", { count: "exact", head: true })
      .eq("trailer_id", trailerId)
      .lt("start_at", window.end)
      .gt("end_at", window.start)
    expect(reservationCount).toBe(1)

    const { count: blockCount } = await admin
      .from("trailer_availability_blocks")
      .select("id", { count: "exact", head: true })
      .eq("trailer_id", trailerId)
      .eq("status", "active")
      .eq("block_type", "reservation")
    expect(blockCount).toBe(1)
  }, 60_000)

  it("allows simultaneous requests for non-overlapping windows", async () => {
    const results = await Promise.all([
      hold(W("2029-08-01", "2029-08-05")),
      hold(W("2029-08-05", "2029-08-09")),
      hold(W("2029-08-09", "2029-08-13")),
    ])

    expect(results.filter((r) => !r.error)).toHaveLength(3)
  }, 60_000)

  it("cannot be bypassed by inserting an overlapping booking block directly", async () => {
    const { data } = await hold(W("2029-09-01", "2029-09-05"))
    expect(data).toBeTruthy()

    // Bypasses every RPC. The exclusion constraint is the backstop.
    const { error } = await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerId,
      start_at: "2029-09-02T00:00:00.000Z",
      end_at: "2029-09-04T00:00:00.000Z",
      block_type: "reservation",
      status: "active",
      related_entity_type: "reservation",
    })

    expect(error).not.toBeNull()
    expect(error!.code).toBe("23P01") // exclusion_violation
  })
})

describe("hold expiration", () => {
  it("expires lapsed holds, releases their blocks, and is idempotent", async () => {
    const { data } = await hold(W("2029-10-01", "2029-10-05"))
    await admin
      .from("reservations")
      .update({ hold_expires_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("id", data!.reservation_id)

    const { data: firstSweep } = await admin.rpc("expire_stale_reservations")
    expect(firstSweep).toBeGreaterThanOrEqual(1)

    const { data: reservation } = await admin
      .from("reservations")
      .select("reservation_status, hold_expires_at")
      .eq("id", data!.reservation_id)
      .single()
    expect(reservation!.reservation_status).toBe("expired")
    expect(reservation!.hold_expires_at).toBeNull()

    const { data: block } = await admin
      .from("trailer_availability_blocks")
      .select("status")
      .eq("related_entity_id", data!.reservation_id)
      .single()
    expect(block!.status).toBe("expired")

    // Running again must find nothing left to do.
    const { data: secondSweep } = await admin.rpc("expire_stale_reservations")
    expect(secondSweep).toBe(0)

    // And the window is genuinely free again.
    expect(await conflict(W("2029-10-01", "2029-10-05"))).toBeNull()
  })

  it("leaves a hold that has not yet lapsed alone", async () => {
    const { data } = await hold(W("2029-11-01", "2029-11-05"))
    await admin.rpc("expire_stale_reservations")

    const { data: reservation } = await admin
      .from("reservations")
      .select("reservation_status")
      .eq("id", data!.reservation_id)
      .single()
    expect(reservation!.reservation_status).toBe("temporary_hold")
  })

  it("records history and activity for an expiry", async () => {
    const { data } = await hold(W("2029-11-10", "2029-11-14"))
    await admin
      .from("reservations")
      .update({ hold_expires_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("id", data!.reservation_id)
    await admin.rpc("expire_stale_reservations")

    const { data: history } = await admin
      .from("reservation_status_history")
      .select("previous_status, new_status")
      .eq("reservation_id", data!.reservation_id)
      .eq("new_status", "expired")
    expect(history!.length).toBeGreaterThan(0)
    expect(history![0].previous_status).toBe("temporary_hold")

    const { data: activity } = await admin
      .from("activity_logs")
      .select("activity_type")
      .eq("entity_id", data!.reservation_id)
      .eq("activity_type", "expired")
    expect(activity!.length).toBeGreaterThan(0)
  })
})

describe("conversion to rental", () => {
  async function confirmedReservation(window = W("2029-12-01", "2029-12-06")) {
    const { data } = await hold(window)
    await admin
      .from("reservations")
      .update({
        reservation_status: "confirmed",
        approval_status: "approved",
        hold_expires_at: null,
        estimated_subtotal: 800,
        fees_total: 150,
        deposit_required: 500,
        estimated_total: 1450,
        pricing_breakdown: {
          items: [
            {
              item_type: "trailer_rental",
              description: "4 days at daily rate",
              quantity: 4,
              unit_price: 200,
              total: 800,
            },
            {
              item_type: "cleaning",
              description: "Cleaning fee",
              quantity: 1,
              unit_price: 150,
              total: 150,
            },
          ],
        },
      })
      .eq("id", data!.reservation_id)
    return data!.reservation_id
  }

  it("creates the rental, copies pricing, and rebuilds line items", async () => {
    const reservationId = await confirmedReservation()

    const { data, error } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
      .single()

    expect(error).toBeNull()
    expect(data!.already_converted).toBe(false)
    expect(data!.rental_number).toMatch(/^RNT-\d{4}-\d{6}$/)

    const { data: rental } = await admin
      .from("rentals")
      .select("subtotal, fees_total, deposit_amount, total_amount, balance_due, status")
      .eq("id", data!.rental_id)
      .single()
    expect(Number(rental!.subtotal)).toBe(800)
    expect(Number(rental!.deposit_amount)).toBe(500)
    expect(Number(rental!.total_amount)).toBe(1450)

    const { data: items } = await admin
      .from("rental_items")
      .select("item_type, total")
      .eq("rental_id", data!.rental_id)
      .order("sort_order")
    expect(items).toHaveLength(2)
    expect(items!.map((i) => i.item_type)).toEqual(["trailer_rental", "cleaning"])
  })

  it("hands the availability block to the rental instead of recreating it", async () => {
    const reservationId = await confirmedReservation(W("2030-01-01", "2030-01-06"))

    const { data: before } = await admin
      .from("trailer_availability_blocks")
      .select("id")
      .eq("related_entity_id", reservationId)
      .single()

    const { data } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
      .single()

    const { data: after } = await admin
      .from("trailer_availability_blocks")
      .select("id, block_type, related_entity_type, related_entity_id, status")
      .eq("related_entity_id", data!.rental_id)
      .single()

    // Same row, re-pointed — so the trailer is never briefly unblocked.
    expect(after!.id).toBe(before!.id)
    expect(after!.block_type).toBe("confirmed_rental")
    expect(after!.related_entity_type).toBe("rental")
    expect(after!.status).toBe("active")
  })

  it("returns the existing rental on a repeated request rather than duplicating", async () => {
    const reservationId = await confirmedReservation(W("2030-02-01", "2030-02-06"))

    const first = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
      .single()
    const second = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
      .single()

    expect(first.data!.already_converted).toBe(false)
    expect(second.data!.already_converted).toBe(true)
    expect(second.data!.rental_id).toBe(first.data!.rental_id)

    const { count } = await admin
      .from("rentals")
      .select("id", { count: "exact", head: true })
      .eq("reservation_id", reservationId)
    expect(count).toBe(1)
  })

  it("does not duplicate under simultaneous conversion requests", async () => {
    const reservationId = await confirmedReservation(W("2030-03-01", "2030-03-06"))

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        admin
          .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
          .single()
      )
    )

    const rentalIds = new Set(
      results.filter((r) => !r.error).map((r) => r.data!.rental_id)
    )
    expect(rentalIds.size).toBe(1)

    const { count } = await admin
      .from("rentals")
      .select("id", { count: "exact", head: true })
      .eq("reservation_id", reservationId)
    expect(count).toBe(1)
  }, 60_000)

  it("refuses to convert a reservation that is not confirmed", async () => {
    const { data } = await hold(W("2030-04-01", "2030-04-06"))
    const { error } = await admin
      .rpc("convert_reservation_to_rental", {
        p_reservation_id: data!.reservation_id,
      })
      .single()
    expect(error?.message).toContain("RESERVATION_NOT_CONFIRMED")
  })

  it("marks the reservation converted and records both histories", async () => {
    const reservationId = await confirmedReservation(W("2030-05-01", "2030-05-06"))
    const { data } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
      .single()

    const { data: reservation } = await admin
      .from("reservations")
      .select("reservation_status")
      .eq("id", reservationId)
      .single()
    expect(reservation!.reservation_status).toBe("converted")

    const { data: resHistory } = await admin
      .from("reservation_status_history")
      .select("new_status")
      .eq("reservation_id", reservationId)
      .eq("new_status", "converted")
    expect(resHistory!.length).toBe(1)

    const { data: rentalHistory } = await admin
      .from("rental_status_history")
      .select("new_status")
      .eq("rental_id", data!.rental_id)
    expect(rentalHistory!.length).toBeGreaterThan(0)
  })
})

describe("rental extension", () => {
  async function activeRental(window = W("2030-06-01", "2030-06-06")) {
    const { data: heldData } = await hold(window)
    await admin
      .from("reservations")
      .update({
        reservation_status: "confirmed",
        approval_status: "approved",
        hold_expires_at: null,
        estimated_total: 1000,
      })
      .eq("id", heldData!.reservation_id)
    const { data } = await admin
      .rpc("convert_reservation_to_rental", {
        p_reservation_id: heldData!.reservation_id,
      })
      .single()
    return data!.rental_id
  }

  it("extends the rental and its block together, and bills the extension", async () => {
    const rentalId = await activeRental()

    const { error } = await admin
      .rpc("extend_rental", {
        p_rental_id: rentalId,
        p_new_end_at: "2030-06-10T00:00:00.000Z",
        p_extension_amount: 400,
      })
      .single()
    expect(error).toBeNull()

    const { data: rental } = await admin
      .from("rentals")
      .select("scheduled_end_at, total_amount, balance_due")
      .eq("id", rentalId)
      .single()
    expect(rental!.scheduled_end_at).toBe("2030-06-10T00:00:00+00:00")
    expect(Number(rental!.total_amount)).toBe(1400)

    const { data: block } = await admin
      .from("trailer_availability_blocks")
      .select("end_at")
      .eq("related_entity_id", rentalId)
      .single()
    expect(block!.end_at).toBe("2030-06-10T00:00:00+00:00")

    const { data: items } = await admin
      .from("rental_items")
      .select("item_type, total")
      .eq("rental_id", rentalId)
      .eq("item_type", "extension")
    expect(items).toHaveLength(1)
    expect(Number(items![0].total)).toBe(400)
  })

  it("refuses an extension into a conflicting block, changing nothing", async () => {
    const rentalId = await activeRental(W("2030-07-01", "2030-07-06"))
    await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerId,
      start_at: "2030-07-08T00:00:00.000Z",
      end_at: "2030-07-20T00:00:00.000Z",
      block_type: "maintenance",
      status: "active",
    })

    const { error } = await admin
      .rpc("extend_rental", {
        p_rental_id: rentalId,
        p_new_end_at: "2030-07-15T00:00:00.000Z",
        p_extension_amount: 500,
      })
      .single()
    expect(error?.message).toContain("UNAVAILABLE")

    // The whole call must roll back — no partial date or money change.
    const { data: rental } = await admin
      .from("rentals")
      .select("scheduled_end_at, total_amount")
      .eq("id", rentalId)
      .single()
    expect(rental!.scheduled_end_at).toBe("2030-07-06T00:00:00+00:00")
    expect(Number(rental!.total_amount)).toBe(1000)
  })

  it("refuses an end date that is not later than the current one", async () => {
    const rentalId = await activeRental(W("2030-08-01", "2030-08-06"))
    const { error } = await admin
      .rpc("extend_rental", {
        p_rental_id: rentalId,
        p_new_end_at: "2030-08-04T00:00:00.000Z",
      })
      .single()
    expect(error?.message).toContain("EXTENSION_NOT_LATER")
  })

  it("does not let two simultaneous extensions both take the same space", async () => {
    const rentalId = await activeRental(W("2030-09-01", "2030-09-06"))
    // A second rental sits just beyond, so only a short extension can ever fit.
    const { data: neighbour } = await hold(W("2030-09-12", "2030-09-16"))
    expect(neighbour).toBeTruthy()

    const results = await Promise.all([
      admin
        .rpc("extend_rental", {
          p_rental_id: rentalId,
          p_new_end_at: "2030-09-14T00:00:00.000Z",
        })
        .single(),
      admin
        .rpc("extend_rental", {
          p_rental_id: rentalId,
          p_new_end_at: "2030-09-15T00:00:00.000Z",
        })
        .single(),
    ])

    // Both target space owned by the neighbouring hold, so both must fail.
    expect(results.every((r) => r.error !== null)).toBe(true)

    const { data: rental } = await admin
      .from("rentals")
      .select("scheduled_end_at")
      .eq("id", rentalId)
      .single()
    expect(rental!.scheduled_end_at).toBe("2030-09-06T00:00:00+00:00")
  }, 60_000)

  it("allows an extension that fits before the next booking", async () => {
    const rentalId = await activeRental(W("2030-10-01", "2030-10-06"))
    await hold(W("2030-10-20", "2030-10-24"))

    const { error } = await admin
      .rpc("extend_rental", {
        p_rental_id: rentalId,
        p_new_end_at: "2030-10-18T00:00:00.000Z",
        p_extension_amount: 100,
      })
      .single()
    expect(error).toBeNull()
  })
})

describe("state machine", () => {
  it("permits the documented reservation transitions and refuses the rest", async () => {
    const allowed = async (from: string, to: string) => {
      const { data } = await admin.rpc("reservation_transition_allowed", {
        p_from: from as never,
        p_to: to as never,
      })
      return data
    }

    expect(await allowed("temporary_hold", "awaiting_documents")).toBe(true)
    expect(await allowed("awaiting_approval", "confirmed")).toBe(true)
    expect(await allowed("confirmed", "converted")).toBe(true)
    // Skipping straight from a hold to converted must not be possible.
    expect(await allowed("temporary_hold", "converted")).toBe(false)
    expect(await allowed("expired", "confirmed")).toBe(false)
    expect(await allowed("cancelled", "confirmed")).toBe(false)
    expect(await allowed("converted", "cancelled")).toBe(false)
  })

  it("permits the documented rental transitions and refuses the rest", async () => {
    const allowed = async (from: string, to: string) => {
      const { data } = await admin.rpc("rental_transition_allowed", {
        p_from: from as never,
        p_to: to as never,
      })
      return data
    }

    expect(await allowed("pending", "approved")).toBe(true)
    expect(await allowed("active", "completed")).toBe(true)
    expect(await allowed("pending", "active")).toBe(false)
    expect(await allowed("completed", "active")).toBe(false)
    expect(await allowed("cancelled", "active")).toBe(false)
  })

  it("requires a reason for the transitions that demand one", async () => {
    const { data } = await admin
      .from("reservation_transitions")
      .select("from_status, to_status, requires_reason")
      .eq("to_status", "cancelled")

    expect(data!.length).toBeGreaterThan(0)
    expect(data!.every((row) => row.requires_reason)).toBe(true)
  })
})

describe("booking readiness", () => {
  async function readiness(
    approval: string,
    deposit: string,
    customer = customerId
  ) {
    const { data } = await admin.rpc("booking_readiness", {
      p_customer_id: customer,
      p_approval_status: approval as never,
      p_deposit_status: deposit as never,
      p_start_at: "2029-01-10T00:00:00.000Z",
    })
    return data as Record<string, unknown>
  }

  it("is not ready while documents are missing", async () => {
    const state = await readiness("approved", "paid")
    expect(state.drivers_license).toBe("missing")
    expect(state.insurance).toBe("missing")
    expect(state.ready_for_release).toBe(false)
  })

  it("is not ready while approval is pending", async () => {
    const state = await readiness("pending", "paid")
    expect(state.approval).toBe("pending")
    expect(state.ready_for_release).toBe(false)
  })

  it("is not ready while the deposit is outstanding", async () => {
    const state = await readiness("approved", "required")
    expect(state.deposit).toBe("pending")
    expect(state.ready_for_release).toBe(false)
  })

  it("becomes ready once approved documents are on file and unexpired", async () => {
    for (const type of [
      "drivers_license_front",
      "drivers_license_back",
      "insurance",
    ] as const) {
      const { error: insertError } = await admin.from("customer_documents").insert({
        customer_id: customerId,
        document_type: type,
        storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/f.pdf`,
        mime_type: "application/pdf",
        file_size: 1024,
        status: "approved",
        verification_status: "approved",
        verified_by: verifierId,
        verified_at: new Date().toISOString(),
        expiration_date: "2032-01-01",
      })
      expect(insertError).toBeNull()
    }

    const state = await readiness("approved", "paid")
    expect(state.drivers_license).toBe("approved")
    expect(state.insurance).toBe("approved")
    expect(state.ready_for_release).toBe(true)

    await admin.from("customer_documents").delete().eq("customer_id", customerId)
  })

  it("treats an approved but expired document as expired, not ready", async () => {
    const { error: expiredInsertError } = await admin.from("customer_documents").insert({
      customer_id: secondCustomerId,
      document_type: "insurance",
      storage_path: `customers/${secondCustomerId}/documents/${crypto.randomUUID()}/f.pdf`,
      mime_type: "application/pdf",
      file_size: 1024,
      status: "approved",
      verification_status: "approved",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      // Valid today, expired before the rental starts.
      expiration_date: "2028-01-01",
    })
    expect(expiredInsertError).toBeNull()

    const state = await readiness("approved", "paid", secondCustomerId)
    expect(state.insurance).toBe("expired")
    expect(state.ready_for_release).toBe(false)

    await admin
      .from("customer_documents")
      .delete()
      .eq("customer_id", secondCustomerId)
  })

  it("classifies expiry states against the configured warning window", async () => {
    const near = new Date()
    near.setDate(near.getDate() + 10)

    const { data: soon } = await admin.rpc("document_expiry_state", {
      p_expiration_date: near.toISOString().slice(0, 10),
    })
    expect(soon).toBe("expiring_soon")

    const { data: expired } = await admin.rpc("document_expiry_state", {
      p_expiration_date: "2020-01-01",
    })
    expect(expired).toBe("expired")

    const { data: valid } = await admin.rpc("document_expiry_state", {
      p_expiration_date: "2040-01-01",
    })
    expect(valid).toBe("valid")

    const { data: none } = await admin.rpc("document_expiry_state", {
      // The SQL parameter accepts null; the generated signature does not model that.
      p_expiration_date: null as unknown as string,
    })
    expect(none).toBe("no_expiry")
  })
})
