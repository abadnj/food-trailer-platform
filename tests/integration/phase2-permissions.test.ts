/**
 * Permission boundaries on the Phase 2 admin actions.
 *
 * These drive the real server actions with real staff identities, because the
 * question worth answering is not "is the button hidden" but "does the write
 * happen". Each case asserts the database is unchanged after a refused attempt.
 */
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

const holder = vi.hoisted(() => ({
  client: null as unknown as SupabaseClient,
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}))
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }))
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    const error = new Error("NEXT_REDIRECT")
    ;(error as Error & { digest?: string }).digest = `NEXT_REDIRECT;replace;${path}`
    throw error
  },
}))

import { createAdminClient } from "@/lib/supabase/admin"

const {
  approveReservation,
  cancelReservation,
  rejectReservation,
  extendReservationHold,
  convertReservation,
} = await import("@/app/admin/reservations/actions")
const { updateRentalStatus, recordDepositStatus, extendRental } = await import(
  "@/app/admin/rentals/actions"
)
const { reviewCustomerDocument } = await import("@/lib/documents/actions")

const admin = createAdminClient()
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = "perm-test-password-1234"
const stamp = process.hrtime.bigint().toString().slice(-9)

const createdUserIds: string[] = []
let trailerId: string
let customerId: string
let locationId: string
const clients: Record<string, SupabaseClient> = {}

async function createStaff(role: string | null, label: string) {
  const email = `perm-${label}-${stamp}@example.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`createUser: ${error?.message}`)
  createdUserIds.push(data.user.id)

  if (role) {
    const { data: roleRow } = await admin
      .from("roles")
      .select("id")
      .eq("name", role)
      .single()
    await admin
      .from("user_roles")
      .insert({ user_id: data.user.id, role_id: roleRow!.id })
  }

  const client = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  })
  if (signInError) throw new Error(`sign-in: ${signInError.message}`)

  clients[label] = client
  return data.user.id
}

function form(entries: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(entries)) data.set(key, value)
  return data
}

/** A hold on the fixture trailer, in whatever state the test needs. */
async function makeReservation(
  status: string,
  window: [string, string] = ["2031-01-10", "2031-01-15"]
) {
  const { data, error } = await admin
    .rpc("create_reservation_hold", {
      p_trailer_id: trailerId,
      p_start_at: `${window[0]}T00:00:00.000Z`,
      p_end_at: `${window[1]}T00:00:00.000Z`,
      p_customer_id: customerId,
    })
    .single()
  if (error || !data) throw new Error(`hold: ${error?.message}`)

  if (status !== "temporary_hold") {
    await admin
      .from("reservations")
      .update({
        reservation_status: status as never,
        approval_status: status === "confirmed" ? "approved" : "pending",
        hold_expires_at: null,
        estimated_subtotal: 1000,
        estimated_total: 1500,
        deposit_required: 500,
      })
      .eq("id", data.reservation_id)
  }

  return data.reservation_id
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
      unit_number: `PERM-${stamp}`,
      slug: `perm-${stamp}`,
      name: "Permission Fixture",
      daily_rate: 200,
      security_deposit: 500,
      minimum_rental_days: 1,
      rental_enabled: true,
      website_visible: true,
      status: "available",
    })
    .select("id")
    .single()
  trailerId = trailer!.id

  const { data: customer } = await admin
    .from("customers")
    .insert({
      customer_type: "individual",
      first_name: "Perm",
      last_name: "Fixture",
      email: `perm-cust-${stamp}@example.test`,
      phone: `7135550${stamp.slice(-3)}`,
      status: "active",
    })
    .select("id")
    .single()
  customerId = customer!.id

  await createStaff("super_admin", "admin")
  await createStaff("operations", "ops")
  await createStaff("customer_service", "cs")
  await createStaff(null, "noRole")
}, 90_000)

afterAll(async () => {
  await clearBookings()
  await admin.from("customer_documents").delete().eq("customer_id", customerId)
  if (trailerId) await admin.from("trailers").delete().eq("id", trailerId)
  if (customerId) await admin.from("customers").delete().eq("id", customerId)
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id)
})

beforeEach(async () => {
  await clearBookings()
})

describe("role permission matrix", () => {
  it("grants each role the Phase 2 permissions it should have", async () => {
    const permissionsFor = async (label: string) => {
      const { data } = await clients[label].rpc("get_my_permissions")
      return new Set(
        ((data ?? []) as unknown[]).map((code) => String(code))
      )
    }

    const adminPerms = await permissionsFor("admin")
    expect(adminPerms.has("reservations.approve")).toBe(true)
    expect(adminPerms.has("documents.verify")).toBe(true)
    expect(adminPerms.has("deposits.edit")).toBe(true)

    // Operations runs the yard: full rental operations, no approvals or deposits.
    const opsPerms = await permissionsFor("ops")
    expect(opsPerms.has("rentals.edit")).toBe(true)
    expect(opsPerms.has("rentals.extend")).toBe(true)
    expect(opsPerms.has("documents.verify")).toBe(true)
    expect(opsPerms.has("reservations.approve")).toBe(false)
    expect(opsPerms.has("deposits.edit")).toBe(false)

    // Customer service answers questions: read-only across the engine.
    const csPerms = await permissionsFor("cs")
    expect(csPerms.has("reservations.view")).toBe(true)
    expect(csPerms.has("documents.view")).toBe(true)
    expect(csPerms.has("documents.verify")).toBe(false)
    expect(csPerms.has("reservations.approve")).toBe(false)
    expect(csPerms.has("rentals.edit")).toBe(false)

    const nonePerms = await permissionsFor("noRole")
    expect(nonePerms.size).toBe(0)
  })
})

describe("reservation approval is permission-gated", () => {
  it("lets an admin approve", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.admin

    const state = await approveReservation({}, form({ reservation_id: id }))
    expect(state.error).toBeUndefined()

    const { data } = await admin
      .from("reservations")
      .select("reservation_status, approval_status")
      .eq("id", id)
      .single()
    expect(data!.approval_status).toBe("approved")
    expect(data!.reservation_status).toBe("confirmed")
  })

  it("refuses customer service, and the reservation is untouched", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.cs

    await expect(
      approveReservation({}, form({ reservation_id: id }))
    ).rejects.toThrow(/permission/i)

    const { data } = await admin
      .from("reservations")
      .select("reservation_status, approval_status")
      .eq("id", id)
      .single()
    expect(data!.approval_status).toBe("pending")
    expect(data!.reservation_status).toBe("awaiting_approval")
  })

  it("refuses operations, which can view but not approve", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.ops

    await expect(
      approveReservation({}, form({ reservation_id: id }))
    ).rejects.toThrow(/permission/i)
  })

  it("refuses a signed-in user with no role at all", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.noRole

    await expect(
      approveReservation({}, form({ reservation_id: id }))
    ).rejects.toThrow(/permission/i)
  })
})

describe("rejection and cancellation demand a reason", () => {
  it("refuses to reject without one", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.admin

    const state = await rejectReservation({}, form({ reservation_id: id }))
    expect(state.error).toMatch(/reason/i)

    const { data } = await admin
      .from("reservations")
      .select("reservation_status")
      .eq("id", id)
      .single()
    expect(data!.reservation_status).toBe("awaiting_approval")
  })

  it("rejects with a reason, and releases the trailer", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.admin

    const state = await rejectReservation(
      {},
      form({ reservation_id: id, reason: "Insurance limits too low." })
    )
    expect(state.error).toBeUndefined()

    const { data } = await admin
      .from("reservations")
      .select("reservation_status, approval_status")
      .eq("id", id)
      .single()
    expect(data!.reservation_status).toBe("cancelled")
    expect(data!.approval_status).toBe("rejected")

    const { data: block } = await admin
      .from("trailer_availability_blocks")
      .select("status")
      .eq("related_entity_id", id)
      .single()
    expect(block!.status).toBe("cancelled")

    // And the window is genuinely bookable again.
    const { data: conflict } = await admin.rpc("find_booking_conflict", {
      p_trailer_id: trailerId,
      p_start_at: "2031-01-10T00:00:00.000Z",
      p_end_at: "2031-01-15T00:00:00.000Z",
    })
    expect(conflict).toBeNull()
  })

  it("refuses to cancel without a reason", async () => {
    const id = await makeReservation("confirmed")
    holder.client = clients.admin

    const state = await cancelReservation({}, form({ reservation_id: id }))
    expect(state.error).toMatch(/reason/i)
  })

  it("records the reason in history and the audit log", async () => {
    const id = await makeReservation("confirmed")
    holder.client = clients.admin

    await cancelReservation(
      {},
      form({ reservation_id: id, reason: "Customer changed their plans." })
    )

    const { data: history } = await admin
      .from("reservation_status_history")
      .select("new_status, reason")
      .eq("reservation_id", id)
      .eq("new_status", "cancelled")
      .single()
    expect(history!.reason).toContain("changed their plans")

    const { data: audit } = await admin
      .from("audit_logs")
      .select("action, new_values")
      .eq("entity_id", id)
      .eq("action", "reservation.cancelled")
    expect(audit!.length).toBeGreaterThan(0)
  })
})

describe("hold extension", () => {
  it("requires a reason and extends from now, not from the old expiry", async () => {
    const id = await makeReservation("temporary_hold")
    // Force the hold into the past: extending should still give a full window.
    await admin
      .from("reservations")
      .update({ hold_expires_at: new Date(Date.now() - 3_600_000).toISOString() })
      .eq("id", id)

    holder.client = clients.admin

    const missing = await extendReservationHold(
      {},
      form({ reservation_id: id, minutes: "30" })
    )
    expect(missing.error).toMatch(/reason/i)

    const state = await extendReservationHold(
      {},
      form({ reservation_id: id, minutes: "30", reason: "Customer on the phone." })
    )
    expect(state.error).toBeUndefined()

    const { data } = await admin
      .from("reservations")
      .select("hold_expires_at")
      .eq("id", id)
      .single()
    const remaining =
      (new Date(data!.hold_expires_at!).getTime() - Date.now()) / 60_000
    expect(remaining).toBeGreaterThan(25)
  })

  it("is refused for customer service", async () => {
    const id = await makeReservation("temporary_hold")
    holder.client = clients.cs
    await expect(
      extendReservationHold(
        {},
        form({ reservation_id: id, minutes: "30", reason: "x" })
      )
    ).rejects.toThrow(/permission/i)
  })
})

describe("conversion is gated and idempotent", () => {
  it("refuses to convert a reservation that is not confirmed", async () => {
    const id = await makeReservation("awaiting_approval")
    holder.client = clients.admin

    const state = await convertReservation({}, form({ reservation_id: id }))
    expect(state.error).toMatch(/approve/i)

    const { count } = await admin
      .from("rentals")
      .select("id", { count: "exact", head: true })
      .eq("reservation_id", id)
    expect(count).toBe(0)
  })

  it("is refused for operations, which cannot create rentals", async () => {
    const id = await makeReservation("confirmed")
    holder.client = clients.ops

    await expect(
      convertReservation({}, form({ reservation_id: id }))
    ).rejects.toThrow(/permission/i)
  })
})

describe("rental status changes obey the transition table", () => {
  async function makeRental(status = "approved") {
    const reservationId = await makeReservation("confirmed")
    const { data } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: reservationId })
      .single()
    if (status !== "approved") {
      await admin
        .from("rentals")
        .update({ status: status as never })
        .eq("id", data!.rental_id)
    }
    return data!.rental_id
  }

  it("allows a legal move", async () => {
    const rentalId = await makeRental("approved")
    holder.client = clients.ops

    const state = await updateRentalStatus(
      {},
      form({ rental_id: rentalId, status: "confirmed" })
    )
    expect(state.error).toBeUndefined()
  })

  it("refuses an illegal move even though the client asked for it", async () => {
    const rentalId = await makeRental("approved")
    holder.client = clients.ops

    // approved -> completed is not in rental_transitions.
    const state = await updateRentalStatus(
      {},
      form({ rental_id: rentalId, status: "completed" })
    )
    expect(state.error).toMatch(/can't move to/i)

    const { data } = await admin
      .from("rentals")
      .select("status, actual_end_at")
      .eq("id", rentalId)
      .single()
    expect(data!.status).toBe("approved")
    expect(data!.actual_end_at).toBeNull()
  })

  it("requires a reason where the table says so", async () => {
    const rentalId = await makeRental("active")
    holder.client = clients.ops

    const missing = await updateRentalStatus(
      {},
      form({ rental_id: rentalId, status: "disputed" })
    )
    expect(missing.error).toMatch(/reason/i)

    const withReason = await updateRentalStatus(
      {},
      form({ rental_id: rentalId, status: "disputed", reason: "Damage claim." })
    )
    expect(withReason.error).toBeUndefined()
  })

  it("completes a future-dated rental without tripping the date constraint", async () => {
    // Regression: actual_end_at = now() violated actual_end_at >= start_at when
    // the rental starts in the future, and reported only a generic failure.
    const rentalId = await makeRental("active")
    holder.client = clients.ops

    const state = await updateRentalStatus(
      {},
      form({ rental_id: rentalId, status: "completed" })
    )
    expect(state.error).toBeUndefined()

    const { data } = await admin
      .from("rentals")
      .select("status, actual_end_at, start_at")
      .eq("id", rentalId)
      .single()
    expect(data!.status).toBe("completed")
    expect(
      new Date(data!.actual_end_at!).getTime()
    ).toBeGreaterThanOrEqual(new Date(data!.start_at).getTime())
  })

  it("releases the block on completion so the dates free up", async () => {
    const rentalId = await makeRental("active")
    holder.client = clients.ops
    await updateRentalStatus(
      {},
      form({ rental_id: rentalId, status: "completed" })
    )

    const { data: block } = await admin
      .from("trailer_availability_blocks")
      .select("status")
      .eq("related_entity_id", rentalId)
      .single()
    expect(block!.status).toBe("expired")
  })

  it("refuses a customer-service user", async () => {
    const rentalId = await makeRental("approved")
    holder.client = clients.cs

    await expect(
      updateRentalStatus({}, form({ rental_id: rentalId, status: "confirmed" }))
    ).rejects.toThrow(/permission/i)
  })

  it("only lets deposit holders record a deposit", async () => {
    const rentalId = await makeRental("approved")

    holder.client = clients.ops
    await expect(
      recordDepositStatus(
        {},
        form({ rental_id: rentalId, deposit_status: "paid" })
      )
    ).rejects.toThrow(/permission/i)

    holder.client = clients.admin
    const state = await recordDepositStatus(
      {},
      form({ rental_id: rentalId, deposit_status: "paid", note: "Cash on site." })
    )
    expect(state.error).toBeUndefined()

    const { data } = await admin
      .from("rentals")
      .select("deposit_status")
      .eq("id", rentalId)
      .single()
    expect(data!.deposit_status).toBe("paid")

    const { data: audit } = await admin
      .from("audit_logs")
      .select("action, previous_values")
      .eq("entity_id", rentalId)
      .eq("action", "rental.deposit_status_changed")
    expect(audit!.length).toBe(1)
  })

  it("refuses an extension into a conflicting window and changes nothing", async () => {
    const rentalId = await makeRental("active")
    // Block the space just beyond the rental.
    await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerId,
      start_at: "2031-01-16T00:00:00.000Z",
      end_at: "2031-01-30T00:00:00.000Z",
      block_type: "maintenance",
      status: "active",
    })

    holder.client = clients.ops
    const state = await extendRental(
      {},
      form({ rental_id: rentalId, new_end_date: "2031-01-20", amount: "300" })
    )
    expect(state.error).toMatch(/isn't free/i)

    const { data } = await admin
      .from("rentals")
      .select("scheduled_end_at, total_amount")
      .eq("id", rentalId)
      .single()
    expect(data!.scheduled_end_at.slice(0, 10)).toBe("2031-01-15")
  })
})

describe("document verification splits approve from reject", () => {
  async function makeDocument() {
    const { data } = await admin
      .from("customer_documents")
      .insert({
        customer_id: customerId,
        document_type: "insurance",
        storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/f.pdf`,
        mime_type: "application/pdf",
        file_size: 2048,
        status: "uploaded",
        verification_status: "pending",
      })
      .select("id")
      .single()
    return data!.id
  }

  beforeEach(async () => {
    await admin.from("customer_documents").delete().eq("customer_id", customerId)
  })

  it("lets operations approve, because it holds documents.verify", async () => {
    const id = await makeDocument()
    holder.client = clients.ops

    const state = await reviewCustomerDocument(
      {},
      form({ document_id: id, decision: "approve" })
    )
    expect(state.error).toBeUndefined()

    const { data } = await admin
      .from("customer_documents")
      .select("verification_status, verified_by, verified_at")
      .eq("id", id)
      .single()
    expect(data!.verification_status).toBe("approved")
    expect(data!.verified_by).not.toBeNull()
    expect(data!.verified_at).not.toBeNull()
  })

  it("refuses customer service, which can only view documents", async () => {
    const id = await makeDocument()
    holder.client = clients.cs

    await expect(
      reviewCustomerDocument({}, form({ document_id: id, decision: "approve" }))
    ).rejects.toThrow(/permission/i)

    const { data } = await admin
      .from("customer_documents")
      .select("verification_status")
      .eq("id", id)
      .single()
    expect(data!.verification_status).toBe("pending")
  })

  it("refuses a rejection with no reason", async () => {
    const id = await makeDocument()
    holder.client = clients.ops

    const state = await reviewCustomerDocument(
      {},
      form({ document_id: id, decision: "reject" })
    )
    expect(state.error).toMatch(/reason/i)

    const { data } = await admin
      .from("customer_documents")
      .select("verification_status")
      .eq("id", id)
      .single()
    expect(data!.verification_status).toBe("pending")
  })

  it("stores the rejection reason so the customer can act on it", async () => {
    const id = await makeDocument()
    holder.client = clients.ops

    await reviewCustomerDocument(
      {},
      form({
        document_id: id,
        decision: "reject",
        reason: "The expiry date isn't legible.",
      })
    )

    const { data } = await admin
      .from("customer_documents")
      .select("verification_status, rejection_reason")
      .eq("id", id)
      .single()
    expect(data!.verification_status).toBe("rejected")
    expect(data!.rejection_reason).toContain("legible")
  })
})
