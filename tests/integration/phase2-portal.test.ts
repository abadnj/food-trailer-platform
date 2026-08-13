/**
 * Portal ownership, Rent Again, and the calendar's range scoping.
 *
 * The ownership cases matter most: they assert that a customer reaching for
 * another customer's record gets nothing, driven through the same loaders the
 * pages use rather than by re-implementing the query in the test.
 */
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const holder = vi.hoisted(() => ({
  client: null as unknown as SupabaseClient,
}))
const nav = vi.hoisted(() => ({ target: null as string | null }))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}))

// next/headers cookies() needs a request scope that vitest has no equivalent
// for. The cookie is not what these tests are about — ownership, repricing and
// document reuse are — and the real cookie path is exercised by the browser
// run instead.
vi.mock("@/lib/reservations/session", () => ({
  setReservationCookie: async () => undefined,
  getReservationCookie: async () => null,
  clearReservationCookie: async () => undefined,
}))
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }))
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    nav.target = path
    const error = new Error("NEXT_REDIRECT")
    ;(error as Error & { digest?: string }).digest = `NEXT_REDIRECT;replace;${path}`
    throw error
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))

import { createAdminClient } from "@/lib/supabase/admin"

const { loadOwnedRental, loadOwnedReservation } = await import("@/lib/db/portal")
const { startRentAgain } = await import("@/lib/reservations/actions")
const { loadCalendarEvents, monthGrid, weekGrid } = await import(
  "@/lib/db/calendar"
)
const { loadReadiness } = await import("@/lib/db/reservations")

const admin = createAdminClient()
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = "portal-test-password-1234"
const stamp = process.hrtime.bigint().toString().slice(-9)

const createdUserIds: string[] = []
let trailerId: string
let locationId: string
let verifierId: string
const parties: Record<
  "a" | "b",
  { userId: string; customerId: string; client: SupabaseClient }
> = {} as never

async function createCustomerAccount(label: "a" | "b") {
  const email = `portal-${label}-${stamp}@example.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`createUser: ${error?.message}`)
  createdUserIds.push(data.user.id)

  const { data: customer } = await admin
    .from("customers")
    .insert({
      auth_user_id: data.user.id,
      customer_type: "individual",
      first_name: label === "a" ? "Ada" : "Bea",
      last_name: "Portal",
      email,
      phone: `71355${label === "a" ? "1" : "2"}${stamp.slice(-4)}`,
      status: "active",
    })
    .select("id")
    .single()

  const client = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  await client.auth.signInWithPassword({ email, password: PASSWORD })

  parties[label] = {
    userId: data.user.id,
    customerId: customer!.id,
    client,
  }
}

function form(entries: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(entries)) data.set(key, value)
  return data
}

async function completedRentalFor(
  customerId: string,
  window: [string, string] = ["2031-03-01", "2031-03-05"]
) {
  const { data: hold, error } = await admin
    .rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: `${window[0]}T00:00:00.000Z`,
      p_end_at: `${window[1]}T00:00:00.000Z`,
      p_customer_id: customerId,
      p_fulfillment: "delivery",
      p_delivery_miles: 30,
    })
    .single()
  if (error || !hold) throw new Error(`hold: ${error?.message}`)

  await admin
    .from("reservations")
    .update({
      reservation_status: "confirmed",
      approval_status: "approved",
      hold_expires_at: null,
      estimated_subtotal: 800,
      fees_total: 250,
      deposit_required: 500,
      estimated_total: 1550,
    })
    .eq("id", hold.reservation_id)

  const { data: converted } = await admin
    .rpc("convert_reservation_to_rental", {
      p_reservation_id: hold.reservation_id,
    })
    .single()

  await admin
    .from("rentals")
    .update({ status: "completed", actual_end_at: `${window[1]}T00:00:00.000Z` })
    .eq("id", converted!.rental_id)

  await admin
    .from("trailer_availability_blocks")
    .update({ status: "expired" })
    .eq("related_entity_id", converted!.rental_id)

  return { rentalId: converted!.rental_id, reservationId: hold.reservation_id }
}

async function clearBookings() {
  await admin.from("rentals").delete().eq("trailer_id", trailerId)
  await admin.from("reservations").delete().eq("trailer_id", trailerId)
  await admin.from("trailer_availability_blocks").delete().eq("trailer_id", trailerId)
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

  const { data: trailer } = await admin
    .from("trailers")
    .insert({
      location_id: locationId,
      unit_number: `PORT-${stamp}`,
      slug: `port-${stamp}`,
      name: "Portal Fixture",
      daily_rate: 200,
      security_deposit: 500,
      cleaning_fee: 100,
      minimum_rental_days: 1,
      rental_enabled: true,
      website_visible: true,
      status: "available",
    })
    .select("id")
    .single()
  trailerId = trailer!.id

  const { data: verifier } = await admin.auth.admin.createUser({
    email: `portal-verifier-${stamp}@example.test`,
    password: PASSWORD,
    email_confirm: true,
  })
  verifierId = verifier!.user!.id
  createdUserIds.push(verifierId)

  await createCustomerAccount("a")
  await createCustomerAccount("b")
}, 90_000)

afterAll(async () => {
  await clearBookings()
  for (const party of Object.values(parties)) {
    await admin.from("customer_documents").delete().eq("customer_id", party.customerId)
    await admin.from("customers").delete().eq("id", party.customerId)
  }
  if (trailerId) await admin.from("trailers").delete().eq("id", trailerId)
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id)
})

beforeEach(async () => {
  await clearBookings()
  nav.target = null
})

describe("portal ownership", () => {
  it("loads a customer's own reservation", async () => {
    const { reservationId } = await completedRentalFor(parties.a.customerId)
    const found = await loadOwnedReservation(reservationId, parties.a.customerId)
    expect(found?.id).toBe(reservationId)
  })

  it("returns null for another customer's reservation", async () => {
    const { reservationId } = await completedRentalFor(parties.a.customerId)
    // The customer id is a filter, not a post-hoc check, so B's request simply
    // does not match A's row.
    const found = await loadOwnedReservation(reservationId, parties.b.customerId)
    expect(found).toBeNull()
  })

  it("loads a customer's own rental but not another's", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)

    expect((await loadOwnedRental(rentalId, parties.a.customerId))?.id).toBe(
      rentalId
    )
    expect(await loadOwnedRental(rentalId, parties.b.customerId)).toBeNull()
  })

  it("does not leak a rental through a soft-deleted record", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)
    await admin
      .from("rentals")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", rentalId)

    expect(await loadOwnedRental(rentalId, parties.a.customerId)).toBeNull()
  })
})

describe("Rent Again", () => {
  it("creates a fresh reservation with the new dates and keeps the old rental intact", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)
    holder.client = parties.a.client

    await expect(
      startRentAgain(
        {},
        form({
          rental_id: rentalId,
          start_date: "2031-06-01",
          end_date: "2031-06-05",
        })
      )
    ).rejects.toThrow(/NEXT_REDIRECT/)

    expect(nav.target).toContain("/reserve/")
    expect(nav.target).toContain("/delivery")

    const { data: fresh } = await admin
      .from("reservations")
      .select(
        "id, start_at, end_at, source, pickup_or_delivery, delivery_miles, reservation_status, estimated_total, customer_id"
      )
      .eq("customer_id", parties.a.customerId)
      .eq("source", "repeat_customer")
      .single()

    // New dates, not the old ones.
    expect(fresh!.start_at.slice(0, 10)).toBe("2031-06-01")
    expect(fresh!.reservation_status).toBe("temporary_hold")
    // Still-true preferences carried over.
    expect(fresh!.pickup_or_delivery).toBe("delivery")
    expect(Number(fresh!.delivery_miles)).toBe(30)
    // Repriced rather than copied: a fresh hold starts unpriced only briefly, so
    // assert it ended up with a real figure of its own.
    expect(Number(fresh!.estimated_total)).toBeGreaterThan(0)

    // Exactly one rental still exists — Rent Again must not duplicate it.
    const { count } = await admin
      .from("rentals")
      .select("id", { count: "exact", head: true })
      .eq("trailer_id", trailerId)
    expect(count).toBe(1)
  })

  it("refuses to seed a reservation from another customer's rental", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)
    holder.client = parties.b.client

    const state = await startRentAgain(
      {},
      form({
        rental_id: rentalId,
        start_date: "2031-07-01",
        end_date: "2031-07-05",
      })
    )

    expect(state.error).toMatch(/couldn't find that rental/i)

    const { count } = await admin
      .from("reservations")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", parties.b.customerId)
    expect(count).toBe(0)
  })

  it("reports a conflict as unavailability rather than succeeding", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)
    // Somebody else takes the window first.
    await admin.rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: "2031-08-01T00:00:00.000Z",
      p_end_at: "2031-08-05T00:00:00.000Z",
      p_customer_id: parties.b.customerId,
    })

    holder.client = parties.a.client
    const state = await startRentAgain(
      {},
      form({
        rental_id: rentalId,
        start_date: "2031-08-02",
        end_date: "2031-08-04",
      })
    )

    expect(state.error).toMatch(/no longer available/i)
  })

  it("reuses documents that are approved and still valid", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)

    for (const type of [
      "drivers_license_front",
      "drivers_license_back",
      "insurance",
    ] as const) {
      const { error } = await admin.from("customer_documents").insert({
        customer_id: parties.a.customerId,
        document_type: type,
        storage_path: `customers/${parties.a.customerId}/documents/${crypto.randomUUID()}/f.pdf`,
        mime_type: "application/pdf",
        file_size: 1024,
        status: "approved",
        verification_status: "approved",
        verified_by: verifierId,
        verified_at: new Date().toISOString(),
        expiration_date: "2035-01-01",
      })
      expect(error).toBeNull()
    }

    holder.client = parties.a.client
    await expect(
      startRentAgain(
        {},
        form({
          rental_id: rentalId,
          start_date: "2031-09-01",
          end_date: "2031-09-05",
        })
      )
    ).rejects.toThrow(/NEXT_REDIRECT/)

    const { data: fresh } = await admin
      .from("reservations")
      .select("id, approval_status, deposit_status, start_at")
      .eq("customer_id", parties.a.customerId)
      .eq("source", "repeat_customer")
      .single()

    // Readiness sees the existing documents; the customer is not asked again.
    const readiness = await loadReadiness({
      customerId: parties.a.customerId,
      approvalStatus: fresh!.approval_status,
      depositStatus: fresh!.deposit_status,
      startAt: fresh!.start_at,
    })
    expect(readiness?.drivers_license).toBe("approved")
    expect(readiness?.insurance).toBe("approved")

    await admin
      .from("customer_documents")
      .delete()
      .eq("customer_id", parties.a.customerId)
  })

  it("does not reuse a document that expires before the new rental starts", async () => {
    const { rentalId } = await completedRentalFor(parties.a.customerId)

    await admin.from("customer_documents").insert({
      customer_id: parties.a.customerId,
      document_type: "insurance",
      storage_path: `customers/${parties.a.customerId}/documents/${crypto.randomUUID()}/f.pdf`,
      mime_type: "application/pdf",
      file_size: 1024,
      status: "approved",
      verification_status: "approved",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      // Valid today, but not by the new rental's start date.
      expiration_date: "2031-10-01",
    })

    holder.client = parties.a.client
    await expect(
      startRentAgain(
        {},
        form({
          rental_id: rentalId,
          start_date: "2031-12-01",
          end_date: "2031-12-05",
        })
      )
    ).rejects.toThrow(/NEXT_REDIRECT/)

    const { data: fresh } = await admin
      .from("reservations")
      .select("id, approval_status, deposit_status, start_at")
      .eq("customer_id", parties.a.customerId)
      .eq("source", "repeat_customer")
      .single()

    const readiness = await loadReadiness({
      customerId: parties.a.customerId,
      approvalStatus: fresh!.approval_status,
      depositStatus: fresh!.deposit_status,
      startAt: fresh!.start_at,
    })
    expect(readiness?.insurance).toBe("expired")
    expect(readiness?.ready_for_release).toBe(false)

    await admin
      .from("customer_documents")
      .delete()
      .eq("customer_id", parties.a.customerId)
  })
})

describe("calendar range scoping", () => {
  it("returns a booking that overlaps the window without being contained by it", async () => {
    // Spans the whole of March, so a March window must show it even though it
    // starts in February.
    await admin.rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: "2031-02-20T00:00:00.000Z",
      p_end_at: "2031-04-10T00:00:00.000Z",
      p_customer_id: parties.a.customerId,
    })

    const march = monthGrid(2031, 2)
    const events = await loadCalendarEvents(
      { from: march.from, to: march.to },
      { trailerId }
    )
    expect(events.length).toBeGreaterThan(0)
    expect(events.some((event) => event.kind === "reservation")).toBe(true)
  })

  it("excludes bookings entirely outside the window", async () => {
    await admin.rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: "2031-02-01T00:00:00.000Z",
      p_end_at: "2031-02-05T00:00:00.000Z",
      p_customer_id: parties.a.customerId,
    })

    // June, nowhere near February.
    const june = monthGrid(2031, 5)
    const events = await loadCalendarEvents(
      { from: june.from, to: june.to },
      { trailerId }
    )
    expect(events).toHaveLength(0)
  })

  it("includes operational blocks but not booking-owned blocks, which would double up", async () => {
    await admin.rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: "2031-05-10T00:00:00.000Z",
      p_end_at: "2031-05-14T00:00:00.000Z",
      p_customer_id: parties.a.customerId,
    })
    await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerId,
      start_at: "2031-05-20T00:00:00.000Z",
      end_at: "2031-05-22T00:00:00.000Z",
      block_type: "maintenance",
      status: "active",
      reason: "Annual service",
    })

    const may = monthGrid(2031, 4)
    const events = await loadCalendarEvents(
      { from: may.from, to: may.to },
      { trailerId }
    )

    const reservations = events.filter((e) => e.kind === "reservation")
    const blocks = events.filter((e) => e.kind === "block")
    expect(reservations).toHaveLength(1)
    expect(blocks).toHaveLength(1)
    expect(blocks[0].title).toBe("maintenance")
  })

  it("filters by event kind", async () => {
    await admin.rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: "2031-05-10T00:00:00.000Z",
      p_end_at: "2031-05-14T00:00:00.000Z",
      p_customer_id: parties.a.customerId,
    })

    const may = monthGrid(2031, 4)
    const onlyRentals = await loadCalendarEvents(
      { from: may.from, to: may.to },
      { trailerId, kinds: ["rental"] }
    )
    expect(onlyRentals).toHaveLength(0)
  })

  it("builds a week window of exactly seven days", async () => {
    const week = weekGrid(new Date("2031-05-14T00:00:00.000Z"))
    expect(week.days).toHaveLength(7)
    expect(new Date(week.from).getUTCDay()).toBe(0)
  })

  it("builds a month grid covering whole weeks", async () => {
    const grid = monthGrid(2031, 4)
    expect(grid.days.length % 7).toBe(0)
    expect(new Date(grid.from).getUTCDay()).toBe(0)
  })
})
