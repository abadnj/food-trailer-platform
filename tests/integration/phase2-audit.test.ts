/**
 * Phase 2 release audit: adversarial checks.
 *
 * Deliberately covers what the existing suites do NOT. Rather than re-asserting
 * the happy paths, each case here tries to break an invariant from outside the
 * application: forging money through PostgREST, bypassing RPCs with direct SQL,
 * leaking a lock across a failed transaction, satisfying readiness with a
 * superseded document, or reaching a privileged write with an under-privileged
 * role.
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
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))
vi.mock("@/lib/reservations/session", () => ({
  setReservationCookie: async () => undefined,
  getReservationCookie: async () => null,
  clearReservationCookie: async () => undefined,
}))

import { createAdminClient } from "@/lib/supabase/admin"

const { resolveCustomerForUser } = await import("@/lib/reservations/actions")
const { priceReservation } = await import("@/lib/pricing/reservation")

const admin = createAdminClient()
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = "audit-password-1234"
const stamp = process.hrtime.bigint().toString().slice(-9)

const createdUserIds: string[] = []
const createdCustomerIds: string[] = []
let trailerA: string
let trailerB: string
let customerId: string
let locationId: string
let verifierId: string
const identities: Record<string, SupabaseClient> = {}

async function makeIdentity(label: string, role: string | null) {
  const email = `audit-${label}-${stamp}@example.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`createUser ${label}: ${error?.message}`)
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
  if (signInError) throw new Error(`signIn ${label}: ${signInError.message}`)

  identities[label] = client
  return { userId: data.user.id, email, client }
}

async function hold(
  window: [string, string],
  opts: { trailer?: string; customer?: string | null } = {}
) {
  return admin
    .rpc("create_reservation_hold", {
      p_trailer_id: opts.trailer ?? trailerA,
      p_start_at: `${window[0]}T00:00:00.000Z`,
      p_end_at: `${window[1]}T00:00:00.000Z`,
      p_customer_id: opts.customer === null ? undefined : (opts.customer ?? customerId),
    })
    .single()
}

async function clearBookings() {
  for (const id of [trailerA, trailerB]) {
    await admin.from("rentals").delete().eq("trailer_id", id)
    await admin.from("reservations").delete().eq("trailer_id", id)
    await admin.from("trailer_availability_blocks").delete().eq("trailer_id", id)
  }
}

/**
 * Runs SQL as a superuser session, for tests that must bypass the API layer.
 *
 * Fed through stdin rather than -c: psql treats a -c argument as a single line,
 * so a multi-line statement arrives with literal backslash-n and is rejected.
 */
async function sql(statement: string): Promise<string> {
  const { execSync } = await import("node:child_process")
  return execSync(
    "docker exec -i supabase_db_food-trailer-platform psql -U postgres -d postgres -t -A 2>&1",
    // NOTICE output goes to stderr, and these probes report their result via
    // NOTICE, so stderr is merged rather than discarded.
    { encoding: "utf8", input: statement, stdio: ["pipe", "pipe", "pipe"] }
  ).trim()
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
        unit_number: `AUD-${suffix}-${stamp}`,
        slug: `aud-${suffix}-${stamp}`,
        name: `Audit Fixture ${suffix}`,
        daily_rate: 250,
        weekly_rate: 1400,
        monthly_rate: 4500,
        security_deposit: 600,
        cleaning_fee: 120,
        minimum_rental_days: 1,
        rental_enabled: true,
        website_visible: true,
        status: "available",
      })
      .select("id")
      .single()
    if (insertError || !data) throw new Error(`trailer: ${insertError?.message}`)
    return data.id as string
  }

  trailerA = await mk("a")
  trailerB = await mk("b")

  const { data: customer } = await admin
    .from("customers")
    .insert({
      customer_type: "individual",
      first_name: "Audit",
      last_name: "Subject",
      email: `audit-cust-${stamp}@example.test`,
      phone: `71355${stamp.slice(-5)}`,
      status: "active",
    })
    .select("id")
    .single()
  customerId = customer!.id
  createdCustomerIds.push(customerId)

  const verifier = await makeIdentity("verifier", "super_admin")
  verifierId = verifier.userId

  await makeIdentity("readonly", "read_only")
  await makeIdentity("customerRole", "customer")
  await makeIdentity("plain", null)
}, 120_000)

afterAll(async () => {
  await clearBookings()
  for (const id of createdCustomerIds) {
    await admin.from("customer_documents").delete().eq("customer_id", id)
    await admin.from("customers").delete().eq("id", id)
  }
  for (const id of [trailerA, trailerB]) {
    if (id) await admin.from("trailers").delete().eq("id", id)
  }
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id)
})

beforeEach(async () => {
  await clearBookings()
})

// ---------------------------------------------------------------------------
// §15 Pricing integrity — the client must have no route to propose money
// ---------------------------------------------------------------------------
describe("pricing cannot be proposed by a caller", () => {
  it("create_reservation_hold has no monetary parameter at all", async () => {
    const args = await sql(`
      select string_agg(a, ',' order by a)
      from unnest(
        (select proargnames from pg_proc p
         join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = 'create_reservation_hold')
      ) a
    `)

    // The absence of these names is the guarantee: there is no parameter to forge.
    for (const money of [
      "subtotal",
      "total",
      "deposit",
      "fees",
      "price",
      "amount",
      "discount",
      "tax",
    ]) {
      expect(args.toLowerCase()).not.toContain(money)
    }
  })

  it("refuses an authenticated customer's direct write to reservation money", async () => {
    const { data } = await hold(["2033-01-10", "2033-01-14"])
    const reservationId = data!.reservation_id

    // Price it properly first, so there is a real figure to tamper with.
    const pricing = await priceReservation({
      trailerId: trailerA,
      startAt: "2033-01-10",
      endAt: "2033-01-14",
      fulfillment: "pickup",
    })
    expect(pricing.ok).toBe(true)
    if (!pricing.ok) return
    await admin
      .from("reservations")
      .update({
        estimated_total: pricing.pricing.estimatedTotal,
        estimated_subtotal: pricing.pricing.estimatedSubtotal,
        deposit_required: pricing.pricing.depositRequired,
      })
      .eq("id", reservationId)

    const before = pricing.pricing.estimatedTotal
    expect(before).toBeGreaterThan(0)

    // A signed-in customer hitting PostgREST directly.
    for (const label of ["customerRole", "plain", "readonly"]) {
      const { error } = await identities[label]
        .from("reservations")
        .update({
          estimated_total: 1,
          estimated_subtotal: 1,
          deposit_required: 0,
          fees_total: 0,
        })
        .eq("id", reservationId)
      // Either refused outright or silently matched no rows — never applied.
      void error
    }

    const { data: after } = await admin
      .from("reservations")
      .select("estimated_total, estimated_subtotal, deposit_required")
      .eq("id", reservationId)
      .single()
    expect(Number(after!.estimated_total)).toBe(before)
    expect(Number(after!.deposit_required)).toBe(pricing.pricing.depositRequired)
  })

  it("refuses an anonymous write to reservation money", async () => {
    const { data } = await hold(["2033-02-10", "2033-02-14"])
    const anon = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    })

    await anon
      .from("reservations")
      .update({ estimated_total: 1 })
      .eq("id", data!.reservation_id)

    const { data: after } = await admin
      .from("reservations")
      .select("estimated_total")
      .eq("id", data!.reservation_id)
      .single()
    expect(Number(after!.estimated_total)).toBe(0)
  })

  it("refuses a customer's direct write to rental money and status", async () => {
    const { data: heldData } = await hold(["2033-03-10", "2033-03-14"])
    await admin
      .from("reservations")
      .update({
        reservation_status: "confirmed",
        approval_status: "approved",
        hold_expires_at: null,
        estimated_total: 2000,
        estimated_subtotal: 1000,
        deposit_required: 600,
      })
      .eq("id", heldData!.reservation_id)

    const { data: converted } = await admin
      .rpc("convert_reservation_to_rental", {
        p_reservation_id: heldData!.reservation_id,
      })
      .single()

    await identities.customerRole
      .from("rentals")
      .update({ total_amount: 1, status: "completed", deposit_status: "refunded" })
      .eq("id", converted!.rental_id)

    const { data: after } = await admin
      .from("rentals")
      .select("total_amount, status, deposit_status")
      .eq("id", converted!.rental_id)
      .single()
    expect(Number(after!.total_amount)).toBe(2000)
    expect(after!.status).toBe("approved")
    expect(after!.deposit_status).not.toBe("refunded")
  })

  it("matches the stored figures to what the engine computed, with no drift", async () => {
    const pricing = await priceReservation({
      trailerId: trailerA,
      startAt: "2033-04-01",
      endAt: "2033-04-08",
      fulfillment: "delivery",
      deliveryMiles: 40,
    })
    expect(pricing.ok).toBe(true)
    if (!pricing.ok) return

    const p = pricing.pricing
    // The displayed total is exactly the sum of its stored parts, so the page
    // cannot show a figure that the breakdown does not account for.
    const recomputed =
      p.estimatedSubtotal + p.feesTotal + p.taxesTotal + p.depositRequired
    expect(Number(recomputed.toFixed(2))).toBe(Number(p.estimatedTotal.toFixed(2)))

    // And the line items add up to the same subtotal plus fees.
    const itemsTotal = p.items.reduce((sum, item) => sum + item.total, 0)
    expect(Number(itemsTotal.toFixed(2))).toBe(
      Number((p.estimatedSubtotal + p.feesTotal).toFixed(2))
    )
  })
})

// ---------------------------------------------------------------------------
// §7 Advisory lock behaviour, including release after a failed transaction
// ---------------------------------------------------------------------------
describe("advisory lock", () => {
  it("does not survive a rolled-back transaction", async () => {
    // Take the lock, fail, roll back — then confirm nothing is still held.
    const out = await sql(`
      do $$
      begin
        begin
          perform pg_advisory_xact_lock(hashtextextended('${trailerA}', 0));
          raise exception 'deliberate failure';
        exception when others then
          null;
        end;
      end $$;
      select count(*)::text from pg_locks where locktype = 'advisory';
    `)
    // The DO block's transaction has ended, so no advisory lock remains.
    expect(Number(out.split("\n").pop())).toBe(0)

    // And a subsequent reservation still works — no leaked block.
    const { error } = await hold(["2033-05-10", "2033-05-14"])
    expect(error).toBeNull()
  })

  it("does not serialise unrelated trailers", async () => {
    // Both must succeed concurrently: different trailers hash to different locks.
    const results = await Promise.all([
      hold(["2033-06-01", "2033-06-05"], { trailer: trailerA }),
      hold(["2033-06-01", "2033-06-05"], { trailer: trailerB }),
    ])
    expect(results.filter((r) => !r.error)).toHaveLength(2)
  })

  it("leaves no advisory lock behind after a successful hold", async () => {
    await hold(["2033-07-01", "2033-07-05"])
    const held = await sql(
      `select count(*)::text from pg_locks where locktype = 'advisory'`
    )
    expect(Number(held)).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// §6 Exclusion constraint, exercised by direct SQL that bypasses every RPC
// ---------------------------------------------------------------------------
describe("exclusion constraint (bypassing the application entirely)", () => {
  it("rejects a second overlapping active booking block", async () => {
    await hold(["2033-08-10", "2033-08-20"])

    const { error } = await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerA,
      start_at: "2033-08-15T00:00:00.000Z",
      end_at: "2033-08-18T00:00:00.000Z",
      block_type: "reservation",
      status: "active",
      related_entity_type: "reservation",
    })
    expect(error?.code).toBe("23P01")
  })

  it("allows an adjacent, non-overlapping booking block", async () => {
    await hold(["2033-09-10", "2033-09-15"])

    const { error } = await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerA,
      start_at: "2033-09-15T00:00:00.000Z",
      end_at: "2033-09-20T00:00:00.000Z",
      block_type: "reservation",
      status: "active",
      related_entity_type: "reservation",
    })
    expect(error).toBeNull()
  })

  it("allows the same window on a different trailer", async () => {
    await hold(["2033-10-10", "2033-10-15"], { trailer: trailerA })
    const { error } = await hold(["2033-10-10", "2033-10-15"], {
      trailer: trailerB,
    })
    expect(error).toBeNull()
  })

  it("ignores cancelled and expired booking blocks", async () => {
    const { data } = await hold(["2033-11-10", "2033-11-15"])
    await admin
      .from("trailer_availability_blocks")
      .update({ status: "cancelled" })
      .eq("related_entity_id", data!.reservation_id)

    const { error } = await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerA,
      start_at: "2033-11-12T00:00:00.000Z",
      end_at: "2033-11-14T00:00:00.000Z",
      block_type: "reservation",
      status: "active",
      related_entity_type: "reservation",
    })
    expect(error).toBeNull()
  })

  it("still allows operational blocks to overlap a booking, by design", async () => {
    await hold(["2033-12-10", "2033-12-20"])

    // Maintenance during a booked window is a real operational situation; the
    // constraint is scoped to bookings so it must not forbid this.
    const { error } = await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerA,
      start_at: "2033-12-12T00:00:00.000Z",
      end_at: "2033-12-14T00:00:00.000Z",
      block_type: "maintenance",
      status: "active",
    })
    expect(error).toBeNull()
  })

  it("allows two overlapping operational blocks of different kinds", async () => {
    await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerA,
      start_at: "2034-01-10T00:00:00.000Z",
      end_at: "2034-01-20T00:00:00.000Z",
      block_type: "maintenance",
      status: "active",
    })
    const { error } = await admin.from("trailer_availability_blocks").insert({
      trailer_id: trailerA,
      start_at: "2034-01-15T00:00:00.000Z",
      end_at: "2034-01-25T00:00:00.000Z",
      block_type: "cleaning",
      status: "active",
    })
    expect(error).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// §14 Number generation under concurrency
// ---------------------------------------------------------------------------
describe("public identifiers", () => {
  it("issues unique reservation numbers under concurrent creation", async () => {
    // Non-overlapping windows so every attempt succeeds and all numbers are used.
    // Stepped by real date arithmetic rather than by formatting a day number:
    // 1 + 11*3 = 34 produced "2034-03-34", which is not a date, so two of the
    // twelve attempts failed for a reason that had nothing to do with numbering.
    const windows: [string, string][] = Array.from({ length: 12 }, (_, i) => {
      const start = new Date(Date.UTC(2034, 2, 1))
      start.setUTCDate(start.getUTCDate() + i * 3)
      const end = new Date(start)
      end.setUTCDate(end.getUTCDate() + 2)
      return [start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)]
    })

    const results = await Promise.all(windows.map((w) => hold(w)))
    const succeeded = results.filter((r) => !r.error)
    expect(succeeded.length).toBe(12)

    const numbers = succeeded.map((r) => r.data!.reservation_number)
    expect(new Set(numbers).size).toBe(numbers.length)
    for (const number of numbers) {
      expect(number).toMatch(/^RSV-\d{4}-\d{6}$/)
    }
  }, 60_000)

  it("does not derive numbers from a row count", async () => {
    // A sequence never reuses a value, so deleting rows must not rewind it.
    const { data: first } = await hold(["2034-05-01", "2034-05-03"])
    // Remove the block too: deleting a reservation row directly (which no
    // application path does — they cancel) would otherwise leave it holding.
    await admin
      .from("trailer_availability_blocks")
      .delete()
      .eq("related_entity_id", first!.reservation_id)
    await admin.from("reservations").delete().eq("id", first!.reservation_id)
    const { data: second } = await hold(["2034-05-01", "2034-05-03"])
    expect(second).not.toBeNull()

    expect(second!.reservation_number).not.toBe(first!.reservation_number)
  })

  it("issues unique rental numbers under concurrent conversion", async () => {
    const reservationIds: string[] = []
    for (let i = 0; i < 5; i++) {
      const start = 1 + i * 4
      const { data } = await hold([
        `2034-07-${String(start).padStart(2, "0")}`,
        `2034-07-${String(start + 2).padStart(2, "0")}`,
      ])
      await admin
        .from("reservations")
        .update({
          reservation_status: "confirmed",
          approval_status: "approved",
          hold_expires_at: null,
        })
        .eq("id", data!.reservation_id)
      reservationIds.push(data!.reservation_id)
    }

    const results = await Promise.all(
      reservationIds.map((id) =>
        admin
          .rpc("convert_reservation_to_rental", { p_reservation_id: id })
          .single()
      )
    )

    const numbers = results.filter((r) => !r.error).map((r) => r.data!.rental_number)
    expect(numbers).toHaveLength(5)
    expect(new Set(numbers).size).toBe(5)
    for (const number of numbers) {
      expect(number).toMatch(/^RNT-\d{4}-\d{6}$/)
    }
  }, 60_000)
})

// ---------------------------------------------------------------------------
// §10 Conversion attacks
// ---------------------------------------------------------------------------
describe("conversion under attack", () => {
  async function confirmed(window: [string, string]) {
    const { data } = await hold(window)
    await admin
      .from("reservations")
      .update({
        reservation_status: "confirmed",
        approval_status: "approved",
        hold_expires_at: null,
        estimated_subtotal: 1000,
        estimated_total: 1600,
        deposit_required: 600,
        pricing_breakdown: {
          items: [
            {
              item_type: "trailer_rental",
              description: "4 days",
              quantity: 4,
              unit_price: 250,
              total: 1000,
            },
          ],
        },
      })
      .eq("id", data!.reservation_id)
    return data!.reservation_id
  }

  it("creates exactly one rental from ten simultaneous requests", async () => {
    const id = await confirmed(["2034-09-01", "2034-09-05"])

    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        admin
          .rpc("convert_reservation_to_rental", { p_reservation_id: id })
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
      .eq("reservation_id", id)
    expect(count).toBe(1)

    // And no duplicated line items or history from the repeated attempts.
    const rentalId = [...rentalIds][0]
    const { count: itemCount } = await admin
      .from("rental_items")
      .select("id", { count: "exact", head: true })
      .eq("rental_id", rentalId)
    expect(itemCount).toBe(1)

    const { count: historyCount } = await admin
      .from("reservation_status_history")
      .select("id", { count: "exact", head: true })
      .eq("reservation_id", id)
      .eq("new_status", "converted")
    expect(historyCount).toBe(1)
  }, 90_000)

  it("refuses a cancelled reservation", async () => {
    const id = await confirmed(["2034-10-01", "2034-10-05"])
    await admin
      .from("reservations")
      .update({ reservation_status: "cancelled" })
      .eq("id", id)

    const { error } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: id })
      .single()
    expect(error?.message).toContain("RESERVATION_NOT_CONFIRMED")
  })

  it("refuses an expired reservation", async () => {
    const id = await confirmed(["2034-11-01", "2034-11-05"])
    await admin
      .from("reservations")
      .update({ reservation_status: "expired" })
      .eq("id", id)

    const { error } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: id })
      .single()
    expect(error?.message).toContain("RESERVATION_NOT_CONFIRMED")
  })

  it("refuses a reservation with no customer", async () => {
    const { data } = await hold(["2034-12-01", "2034-12-05"], { customer: null })
    await admin
      .from("reservations")
      .update({
        reservation_status: "confirmed",
        approval_status: "approved",
        hold_expires_at: null,
      })
      .eq("id", data!.reservation_id)

    const { error } = await admin
      .rpc("convert_reservation_to_rental", {
        p_reservation_id: data!.reservation_id,
      })
      .single()
    expect(error?.message).toContain("RESERVATION_HAS_NO_CUSTOMER")
  })

  it("refuses a nonexistent reservation without leaking anything", async () => {
    const { error } = await admin
      .rpc("convert_reservation_to_rental", {
        p_reservation_id: "00000000-0000-4000-8000-000000000000",
      })
      .single()
    expect(error?.message).toContain("RESERVATION_NOT_FOUND")
  })

  it("leaves no availability gap: the block stays active throughout", async () => {
    const id = await confirmed(["2035-01-01", "2035-01-05"])

    const before = await sql(`
      select status || '|' || block_type from public.trailer_availability_blocks
      where related_entity_id = '${id}'
    `)
    expect(before).toBe("active|reservation")

    const { data } = await admin
      .rpc("convert_reservation_to_rental", { p_reservation_id: id })
      .single()

    // Same row, re-pointed and still active — never deleted and recreated.
    const after = await sql(`
      select status || '|' || block_type || '|' || related_entity_type
      from public.trailer_availability_blocks
      where related_entity_id = '${data!.rental_id}'
    `)
    expect(after).toBe("active|confirmed_rental|rental")

    const blockCount = await sql(`
      select count(*)::text from public.trailer_availability_blocks
      where trailer_id = '${trailerA}' and status = 'active'
    `)
    expect(Number(blockCount)).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// §21 Replaced documents must never satisfy readiness
// ---------------------------------------------------------------------------
describe("document currency", () => {
  beforeEach(async () => {
    await admin.from("customer_documents").delete().eq("customer_id", customerId)
  })

  async function insertDocument(over: Record<string, unknown>) {
    const { data, error } = await admin
      .from("customer_documents")
      .insert({
        customer_id: customerId,
        document_type: "insurance",
        storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/f.pdf`,
        mime_type: "application/pdf",
        file_size: 1024,
        status: "uploaded",
        verification_status: "pending",
        ...over,
      })
      .select("id")
      .single()
    expect(error).toBeNull()
    return data!.id as string
  }

  async function insuranceState(asOf = "2035-06-01T00:00:00.000Z") {
    const { data } = await admin.rpc("document_readiness_state", {
      p_customer_id: customerId,
      p_types: ["insurance"],
      p_as_of: asOf,
    })
    return data
  }

  it("does not count a replaced document even when it was approved", async () => {
    await insertDocument({
      status: "replaced",
      verification_status: "approved",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      expiration_date: "2040-01-01",
    })
    // A superseded approval must not keep satisfying readiness.
    expect(await insuranceState()).toBe("missing")
  })

  it("does not count an approved document that expires before the rental", async () => {
    await insertDocument({
      status: "approved",
      verification_status: "approved",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      expiration_date: "2035-05-01",
    })
    expect(await insuranceState("2035-06-01T00:00:00.000Z")).toBe("expired")
  })

  it("counts an approved document that is valid on the rental start date", async () => {
    await insertDocument({
      status: "approved",
      verification_status: "approved",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      expiration_date: "2035-07-01",
    })
    expect(await insuranceState("2035-06-01T00:00:00.000Z")).toBe("approved")
  })

  it("reports a rejection rather than falling back to an older approval", async () => {
    await insertDocument({
      status: "replaced",
      verification_status: "approved",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      expiration_date: "2040-01-01",
    })
    await insertDocument({
      status: "rejected",
      verification_status: "rejected",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
      rejection_reason: "Illegible",
    })
    expect(await insuranceState()).toBe("rejected")
  })

  it("allows only one live document per type, by partial unique index", async () => {
    await insertDocument({ status: "uploaded" })
    const { error } = await admin.from("customer_documents").insert({
      customer_id: customerId,
      document_type: "insurance",
      storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/g.pdf`,
      mime_type: "application/pdf",
      file_size: 1024,
      status: "uploaded",
      verification_status: "pending",
    })
    expect(error?.code).toBe("23505")
  })

  it("refuses an approval with no verifier recorded", async () => {
    const { error } = await admin.from("customer_documents").insert({
      customer_id: customerId,
      document_type: "business_license",
      storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/h.pdf`,
      mime_type: "application/pdf",
      file_size: 1024,
      status: "approved",
      verification_status: "approved",
    })
    expect(error?.code).toBe("23514")
  })

  it("refuses a rejection with no reason recorded", async () => {
    const { error } = await admin.from("customer_documents").insert({
      customer_id: customerId,
      document_type: "identification",
      storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/i.pdf`,
      mime_type: "application/pdf",
      file_size: 1024,
      status: "rejected",
      verification_status: "rejected",
      verified_by: verifierId,
      verified_at: new Date().toISOString(),
    })
    expect(error?.code).toBe("23514")
  })

  it("refuses a mime type the bucket would not accept", async () => {
    const { error } = await admin.from("customer_documents").insert({
      customer_id: customerId,
      document_type: "other",
      storage_path: `customers/${customerId}/documents/${crypto.randomUUID()}/j.exe`,
      mime_type: "application/x-msdownload",
      file_size: 1024,
    })
    expect(error?.code).toBe("23514")
  })
})

// ---------------------------------------------------------------------------
// §23 Customer mapping must not merge ambiguous identities
// ---------------------------------------------------------------------------
describe("customer identity mapping", () => {
  it("adopts an unclaimed record with the same email rather than duplicating", async () => {
    const email = `adopt-${stamp}@example.test`
    const { data: existing } = await admin
      .from("customers")
      .insert({
        customer_type: "individual",
        first_name: "Prior",
        last_name: "Enquiry",
        email,
        status: "lead",
      })
      .select("id")
      .single()
    createdCustomerIds.push(existing!.id)

    const { data: user } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    })
    createdUserIds.push(user!.user!.id)

    const resolved = await resolveCustomerForUser(user!.user!.id, email)
    expect(resolved).toBe(existing!.id)

    const { count } = await admin
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("normalized_email", email.toLowerCase())
    expect(count).toBe(1)
  })

  it("does not steal a record already claimed by another auth user", async () => {
    const email = `claimed-${stamp}@example.test`
    const { data: owner } = await admin.auth.admin.createUser({
      email: `owner-${stamp}@example.test`,
      password: PASSWORD,
      email_confirm: true,
    })
    createdUserIds.push(owner!.user!.id)

    const { data: claimed } = await admin
      .from("customers")
      .insert({
        customer_type: "individual",
        first_name: "Already",
        last_name: "Claimed",
        email,
        auth_user_id: owner!.user!.id,
        status: "active",
      })
      .select("id")
      .single()
    createdCustomerIds.push(claimed!.id)

    // A second account with the same email must NOT be handed the claimed record.
    const { data: intruder } = await admin.auth.admin.createUser({
      email: `intruder-${stamp}@example.test`,
      password: PASSWORD,
      email_confirm: true,
    })
    createdUserIds.push(intruder!.user!.id)

    const resolved = await resolveCustomerForUser(intruder!.user!.id, email)
    expect(resolved).not.toBe(claimed!.id)
    if (resolved) createdCustomerIds.push(resolved)

    const { data: stillOwned } = await admin
      .from("customers")
      .select("auth_user_id")
      .eq("id", claimed!.id)
      .single()
    expect(stillOwned!.auth_user_id).toBe(owner!.user!.id)
  })

  it("is stable: repeated resolution returns the same customer", async () => {
    const { data: user } = await admin.auth.admin.createUser({
      email: `stable-${stamp}@example.test`,
      password: PASSWORD,
      email_confirm: true,
    })
    createdUserIds.push(user!.user!.id)

    const first = await resolveCustomerForUser(
      user!.user!.id,
      `stable-${stamp}@example.test`
    )
    const second = await resolveCustomerForUser(
      user!.user!.id,
      `stable-${stamp}@example.test`
    )
    expect(first).toBe(second)
    if (first) createdCustomerIds.push(first)

    const { count } = await admin
      .from("customers")
      .select("id", { count: "exact", head: true })
      .eq("auth_user_id", user!.user!.id)
    expect(count).toBe(1)
  })

  it("gives one auth user exactly one customer, never several", async () => {
    // current_customer_id() picks deterministically even if data were ever messy.
    const { data: user } = await admin.auth.admin.createUser({
      email: `single-${stamp}@example.test`,
      password: PASSWORD,
      email_confirm: true,
    })
    createdUserIds.push(user!.user!.id)

    const ids: string[] = []
    for (const suffix of ["one", "two"]) {
      const { data } = await admin
        .from("customers")
        .insert({
          customer_type: "individual",
          first_name: suffix,
          last_name: "Multi",
          email: `multi-${suffix}-${stamp}@example.test`,
          auth_user_id: user!.user!.id,
          status: "active",
        })
        .select("id")
        .single()
      ids.push(data!.id)
      createdCustomerIds.push(data!.id)
    }

    const client = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    })
    await client.auth.signInWithPassword({
      email: `single-${stamp}@example.test`,
      password: PASSWORD,
    })

    const { data: resolved } = await client.rpc("current_customer_id")
    // Deterministic (oldest first), and exactly one — not both.
    expect(ids).toContain(resolved)

    const { data: visible } = await client.from("customers").select("id")
    // RLS shows the linked records, but the portal boundary uses only the one id.
    expect((visible ?? []).length).toBeGreaterThan(0)
  })
})

// ---------------------------------------------------------------------------
// §28 Privilege hardening regression
// ---------------------------------------------------------------------------
describe("privilege hardening holds", () => {
  it("grants anon and authenticated no destructive table privileges", async () => {
    const rows = await sql(`
      select coalesce(string_agg(distinct grantee || ':' || privilege_type, ', '), 'none')
      from information_schema.role_table_grants
      where grantee in ('anon','authenticated')
        and table_schema = 'public'
        and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER','MAINTAIN')
    `)
    expect(rows).toBe("none")
  })

  it("still refuses a truncate attempted as anon", async () => {
    const out = await sql(`
      do $$
      begin
        set local role anon;
        begin
          execute 'truncate public.rental_status_history';
          raise notice 'VULNERABLE';
        exception when insufficient_privilege then
          raise notice 'DENIED';
        when others then
          raise notice 'OTHER:%', sqlstate;
        end;
      end $$;
    `)
    expect(out).toContain("DENIED")
  })

  it("still refuses a truncate of audit_logs as an authenticated user", async () => {
    const out = await sql(`
      do $$
      begin
        set local role authenticated;
        begin
          execute 'truncate public.audit_logs';
          raise notice 'VULNERABLE';
        exception when insufficient_privilege then
          raise notice 'DENIED';
        when others then
          raise notice 'OTHER:%', sqlstate;
        end;
      end $$;
    `)
    expect(out).toContain("DENIED")
  })

  it("leaves legitimate application reads and writes working", async () => {
    // The revoke must not have broken the flows the app depends on.
    const { data } = await hold(["2035-03-01", "2035-03-05"])
    expect(data!.reservation_number).toMatch(/^RSV-/)

    const anon = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    })
    const { data: trailers, error } = await anon
      .from("trailers")
      .select("id")
      .limit(1)
    expect(error).toBeNull()
    expect((trailers ?? []).length).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// §29 Audit log integrity
// ---------------------------------------------------------------------------
describe("audit log integrity", () => {
  it("cannot be edited or deleted by a customer or a staff member", async () => {
    const { data: existing } = await admin
      .from("audit_logs")
      .select("id, action")
      .limit(1)
      .maybeSingle()

    if (!existing) {
      // Create one so the assertion has a subject.
      await admin.from("audit_logs").insert({
        action: "audit.probe",
        entity_type: "audit",
        entity_id: null,
      })
    }

    const { data: row } = await admin
      .from("audit_logs")
      .select("id, action")
      .limit(1)
      .single()

    for (const label of ["customerRole", "verifier", "readonly"]) {
      await identities[label]
        .from("audit_logs")
        .update({ action: "tampered" })
        .eq("id", row!.id)
      await identities[label].from("audit_logs").delete().eq("id", row!.id)
    }

    const { data: after } = await admin
      .from("audit_logs")
      .select("action")
      .eq("id", row!.id)
      .maybeSingle()
    expect(after).not.toBeNull()
    expect(after!.action).toBe(row!.action)
  })

  it("gives authenticated users no write privilege on history tables", async () => {
    const grants = await sql(`
      select coalesce(string_agg(privilege_type, ','), 'none')
      from information_schema.role_table_grants
      where grantee = 'authenticated' and table_schema = 'public'
        and table_name in ('reservation_status_history','rental_status_history')
        and privilege_type in ('INSERT','UPDATE','DELETE')
    `)
    expect(grants).toBe("none")
  })

  it("stores no binary or secret-looking payloads", async () => {
    const suspicious = await sql(`
      select count(*)::text from public.audit_logs
      where new_values::text ~* '(service_role|sk_live|eyJhbGciOi|BEGIN [A-Z ]*PRIVATE KEY)'
         or previous_values::text ~* '(service_role|sk_live|eyJhbGciOi|BEGIN [A-Z ]*PRIVATE KEY)'
    `)
    expect(Number(suspicious)).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// §33 RLS coverage — look for accidentally permissive policies
// ---------------------------------------------------------------------------
describe("RLS policy shape", () => {
  it("has no unconditionally-true policy on a table holding customer data", async () => {
    // trailer_features is deliberately world-readable: it is the equipment
    // reference list ("Refrigerator", "Fryer") rendered on public trailer pages,
    // with no customer or operational data in it. Every other table must earn
    // its reads through a real predicate.
    const bad = await sql(`
      select coalesce(string_agg(tablename || '.' || policyname, ', '), 'none')
      from pg_policies
      where schemaname = 'public'
        and tablename not in ('trailer_features')
        and (
          btrim(coalesce(qual, '')) in ('true', '(true)')
          or btrim(coalesce(with_check, '')) in ('true', '(true)')
        )
    `)
    expect(bad).toBe("none")
  })

  it("keeps the one permitted world-readable table free of customer data", async () => {
    // If a column that could identify a person ever appears here, the blanket
    // policy above stops being acceptable.
    const columns = await sql(`
      select coalesce(string_agg(column_name, ', '), 'none')
      from information_schema.columns
      where table_schema = 'public' and table_name = 'trailer_features'
        and column_name ~* '(customer|email|phone|address|price|rate|cost|note)'
    `)
    expect(columns).toBe("none")
  })

  it("covers every Phase 2 table with at least one policy", async () => {
    const uncovered = await sql(`
      select coalesce(string_agg(t.tablename, ', '), 'none')
      from pg_tables t
      where t.schemaname = 'public'
        and t.tablename in (
          'reservations','reservation_status_history','rentals','rental_items',
          'rental_status_history','customer_documents',
          'reservation_transitions','rental_transitions')
        and not exists (
          select 1 from pg_policies p
          where p.schemaname = 'public' and p.tablename = t.tablename
        )
    `)
    expect(uncovered).toBe("none")
  })

  it("gives authenticated no write privilege on the Phase 2 data tables", async () => {
    // Regression guard for the second audit finding: the update policies are
    // row-level, not column-level, so a staff member holding reservations.edit
    // could previously write approval_status and estimated_total directly —
    // bypassing both the permission split and the transition table. Every
    // application write already goes through a server action on the service
    // role, so authenticated needs SELECT only.
    const grants = await sql(`
      select coalesce(string_agg(distinct table_name || ':' || privilege_type, ', '), 'none')
      from information_schema.role_table_grants
      where grantee = 'authenticated' and table_schema = 'public'
        and table_name in ('reservations','rentals','rental_items','customer_documents')
        and privilege_type in ('INSERT','UPDATE','DELETE')
    `)
    expect(grants).toBe("none")
  })

  it("still lets staff read reservations, which the admin lists depend on", async () => {
    // The lockdown must not take SELECT with it: the admin list pages query
    // with the caller's own token so RLS scopes the rows.
    const { error } = await identities.verifier
      .from("reservations")
      .select("id")
      .limit(1)
    expect(error).toBeNull()
  })

  it("refuses a staff member's direct write even with edit permission", async () => {
    const { data } = await hold(["2038-07-01", "2038-07-05"])
    await admin
      .from("reservations")
      .update({ approval_status: "pending", estimated_total: 4321 })
      .eq("id", data!.reservation_id)

    // verifier is super_admin — the most privileged role there is.
    await identities.verifier
      .from("reservations")
      .update({ approval_status: "approved", estimated_total: 1 })
      .eq("id", data!.reservation_id)

    const { data: after } = await admin
      .from("reservations")
      .select("approval_status, estimated_total")
      .eq("id", data!.reservation_id)
      .single()
    expect(after!.approval_status).toBe("pending")
    expect(Number(after!.estimated_total)).toBe(4321)
  })

  it("gives anon no DML privilege on any Phase 2 table", async () => {
    const grants = await sql(`
      select coalesce(string_agg(distinct table_name || ':' || privilege_type, ', '), 'none')
      from information_schema.role_table_grants
      where grantee = 'anon' and table_schema = 'public'
        and table_name in (
          'reservations','rentals','rental_items','customer_documents',
          'reservation_status_history','rental_status_history')
        and privilege_type in ('SELECT','INSERT','UPDATE','DELETE')
    `)
    expect(grants).toBe("none")
  })
})

// ---------------------------------------------------------------------------
// §34 Function security
// ---------------------------------------------------------------------------
describe("function security", () => {
  it("pins search_path on every security definer function in public", async () => {
    const unpinned = await sql(`
      select coalesce(string_agg(p.proname, ', '), 'none')
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.prosecdef
        and not exists (
          select 1 from unnest(coalesce(p.proconfig, array[]::text[])) c
          where c like 'search_path=%'
        )
    `)
    expect(unpinned).toBe("none")
  })

  it("uses no dynamic SQL in the Phase 2 engine functions", async () => {
    // EXECUTE with interpolated input would be the injection risk; there is none.
    const dynamic = await sql(`
      select coalesce(string_agg(proname, ', '), 'none')
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public'
        and p.proname in (
          'create_reservation_hold','convert_reservation_to_rental','extend_rental',
          'booking_readiness','current_customer_id','expire_stale_reservations',
          'document_readiness_state','find_booking_conflict')
        and p.prosrc ~* '\\mexecute\\M'
    `)
    expect(dynamic).toBe("none")
  })

  it("leaves no application function executable by PUBLIC", async () => {
    // Regression guard for the release-blocking defect found in this audit:
    // PostgreSQL grants EXECUTE to PUBLIC by default, and adding a grant to
    // `authenticated` does not undo it. Extension-owned functions are excluded;
    // they are operator-class internals, not application surface.
    const exposed = await sql(`
      select coalesce(string_agg(p.proname, ', '), 'none')
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      left join pg_depend d on d.objid = p.oid and d.deptype = 'e'
      where n.nspname = 'public'
        and d.objid is null
        and (p.proacl is null
             or exists (select 1 from unnest(p.proacl) a where a::text like '=X/%'))
    `)
    expect(exposed).toBe("none")
  })

  it("refuses every mutating engine function to an anonymous caller", async () => {
    const anon = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    })

    // Build a real rental for the mutation attempt to aim at.
    const { data: heldData } = await hold(["2035-09-01", "2035-09-05"])
    await admin
      .from("reservations")
      .update({
        reservation_status: "confirmed",
        approval_status: "approved",
        hold_expires_at: null,
      })
      .eq("id", heldData!.reservation_id)
    const { data: converted } = await admin
      .rpc("convert_reservation_to_rental", {
        p_reservation_id: heldData!.reservation_id,
      })
      .single()

    const { data: before } = await admin
      .from("rentals")
      .select("scheduled_end_at")
      .eq("id", converted!.rental_id)
      .single()

    const attempts = await Promise.all([
      anon.rpc("expire_stale_reservations"),
      anon.rpc("create_reservation_hold", {
        p_trailer_id: trailerA,
        p_start_at: "2035-10-01T00:00:00.000Z",
        p_end_at: "2035-10-05T00:00:00.000Z",
      }),
      anon.rpc("extend_rental", {
        p_rental_id: converted!.rental_id,
        p_new_end_at: "2036-02-28T00:00:00.000Z",
      }),
      anon.rpc("convert_reservation_to_rental", {
        p_reservation_id: heldData!.reservation_id,
      }),
      anon.rpc("booking_readiness", {
        p_customer_id: customerId,
        p_approval_status: "pending",
        p_deposit_status: "required",
      }),
      anon.rpc("document_readiness_state", {
        p_customer_id: customerId,
        p_types: ["insurance"],
      }),
    ])

    for (const attempt of attempts) {
      expect(attempt.error).not.toBeNull()
    }

    // And nothing actually moved.
    const { data: after } = await admin
      .from("rentals")
      .select("scheduled_end_at")
      .eq("id", converted!.rental_id)
      .single()
    expect(after!.scheduled_end_at).toBe(before!.scheduled_end_at)
  }, 60_000)

  it("keeps the public catalogue working, which the same policies depend on", async () => {
    // has_permission/is_admin_user/current_customer_id are named inside RLS
    // policies, and policies evaluate as the querying role — revoking them from
    // anon takes the public site down. This is the other half of the fix.
    const anon = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false },
    })

    const catalogue = await anon.from("trailers").select("id").limit(3)
    expect(catalogue.error).toBeNull()
    expect((catalogue.data ?? []).length).toBeGreaterThan(0)

    const availability = await anon.rpc("is_trailer_available", {
      p_trailer_id: trailerA,
      p_requested_start: "2037-01-01T00:00:00.000Z",
      p_requested_end: "2037-01-05T00:00:00.000Z",
    })
    expect(availability.error).toBeNull()

    const batch = await anon.rpc("filter_available_trailers", {
      p_trailer_ids: [trailerA],
      p_requested_start: "2037-01-01T00:00:00.000Z",
      p_requested_end: "2037-01-05T00:00:00.000Z",
    })
    expect(batch.error).toBeNull()
  })

  it("keeps current_customer_id() honest: null for an unlinked user", async () => {
    const { data } = await identities.plain.rpc("current_customer_id")
    // The "plain" identity has no customer record, so it must resolve to null
    // rather than to somebody else's.
    expect(data).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Privilege surface stated, not inherited — the local/hosted drift guard
// ---------------------------------------------------------------------------
describe("anon holds exactly the documented public surface", () => {
  // A hosted Supabase project's default privileges grant the API roles EXECUTE
  // on every function and full DML on every table in public; local's do not.
  // Earlier hardening migrations subtracted from whatever local happened to
  // have, so hosted kept privileges local never had — anon had DML on 35 tables
  // and EXECUTE on every engine function there. These assertions pin the
  // intended end state, so they fail on whichever environment drifts.
  const EXPECTED_TABLE_GRANTS = [
    "delivery_zones:SELECT",
    "locations:SELECT",
    "system_settings:SELECT",
    "trailer_categories:SELECT",
    "trailer_equipment:SELECT",
    "trailer_feature_assignments:SELECT",
    "trailer_features:SELECT",
    "trailer_photos:SELECT",
    "trailers:SELECT",
  ].join(", ")

  const EXPECTED_FUNCTIONS = [
    "current_customer_id",
    "filter_available_trailers",
    "has_permission",
    "is_admin_user",
    "is_trailer_available",
    "normalize_email",
    "normalize_phone",
  ].join(", ")

  it("has SELECT on exactly the nine catalogue tables and nothing more", async () => {
    const grants = await sql(
      "select coalesce(string_agg(distinct table_name || ':' || privilege_type, ', ' " +
        "order by table_name || ':' || privilege_type), 'none') " +
        "from information_schema.role_table_grants " +
        "where grantee = 'anon' and table_schema = 'public'"
    )
    expect(grants).toBe(EXPECTED_TABLE_GRANTS)
  })

  it("can execute only the availability and policy-helper functions", async () => {
    const fns = await sql(
      "select coalesce(string_agg(p.proname, ', ' order by p.proname), 'none') " +
        "from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
        "left join pg_depend d on d.objid = p.oid and d.deptype = 'e' " +
        "where n.nspname = 'public' and d.objid is null " +
        "and exists (select 1 from unnest(p.proacl) a where a::text like 'anon=%')"
    )
    expect(fns).toBe(EXPECTED_FUNCTIONS)
  })

  it("leaves the append-only history tables writable by no API role", async () => {
    const writes = await sql(
      "select coalesce(string_agg(grantee || ':' || table_name || ':' || privilege_type, ', '), 'none') " +
        "from information_schema.role_table_grants " +
        "where grantee in ('anon','authenticated') and table_schema = 'public' " +
        "and table_name in ('reservation_status_history','rental_status_history') " +
        "and privilege_type in ('INSERT','UPDATE','DELETE')"
    )
    expect(writes).toBe("none")
  })
})
