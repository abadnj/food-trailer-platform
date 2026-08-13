import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"

/**
 * Calendar data, always scoped to the visible window.
 *
 * Every query here is bounded by the requested range using the standard overlap
 * test, so opening the calendar costs the same whether the business has one month
 * of history or ten years. Loading everything and filtering in the page would get
 * slower forever.
 */

export type CalendarEventKind = "reservation" | "rental" | "block"

export interface CalendarEvent {
  id: string
  kind: CalendarEventKind
  title: string
  detail: string
  start: string
  end: string
  status: string
  href: string
  trailerId: string
  trailerName: string
  locationId: string | null
}

export interface CalendarRange {
  from: string
  to: string
}

/** Month grid boundaries: the whole weeks that contain the month. */
export function monthGrid(year: number, month: number): CalendarRange & {
  days: Date[]
  monthStart: Date
} {
  const monthStart = new Date(Date.UTC(year, month, 1))
  const monthEnd = new Date(Date.UTC(year, month + 1, 1))

  const gridStart = new Date(monthStart)
  gridStart.setUTCDate(gridStart.getUTCDate() - gridStart.getUTCDay())

  const gridEnd = new Date(monthEnd)
  const trailing = 6 - ((gridEnd.getUTCDay() + 6) % 7)
  gridEnd.setUTCDate(gridEnd.getUTCDate() + trailing)

  const days: Date[] = []
  for (
    let cursor = new Date(gridStart);
    cursor < gridEnd;
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  ) {
    days.push(new Date(cursor))
  }

  return {
    from: gridStart.toISOString(),
    to: gridEnd.toISOString(),
    days,
    monthStart,
  }
}

/** Week boundaries containing the given date. */
export function weekGrid(date: Date): CalendarRange & { days: Date[] } {
  const start = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
  start.setUTCDate(start.getUTCDate() - start.getUTCDay())
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 7)

  const days: Date[] = []
  for (
    let cursor = new Date(start);
    cursor < end;
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  ) {
    days.push(new Date(cursor))
  }

  return { from: start.toISOString(), to: end.toISOString(), days }
}

export function dayGrid(date: Date): CalendarRange & { days: Date[] } {
  const start = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  )
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)
  return { from: start.toISOString(), to: end.toISOString(), days: [start] }
}

export async function loadCalendarEvents(
  range: CalendarRange,
  filters: {
    locationId?: string
    trailerId?: string
    kinds?: CalendarEventKind[]
  } = {}
): Promise<CalendarEvent[]> {
  const admin = createAdminClient()
  const wanted = filters.kinds ?? ["reservation", "rental", "block"]

  // Overlap, not containment: a booking that starts before the window and ends
  // inside it must still appear, or long rentals vanish from the month they run
  // through.
  const overlapping = <T extends { lt: (c: string, v: string) => T; gt: (c: string, v: string) => T }>(
    query: T,
    startColumn: string,
    endColumn: string
  ) => query.lt(startColumn, range.to).gt(endColumn, range.from)

  const events: CalendarEvent[] = []

  if (wanted.includes("reservation")) {
    let query = admin
      .from("reservations")
      .select(
        "id, reservation_number, reservation_status, start_at, end_at, trailer_id, location_id, customers(first_name, last_name, company_name), trailers(name)"
      )
      .is("deleted_at", null)
      .in("reservation_status", [
        "temporary_hold",
        "awaiting_documents",
        "awaiting_contract",
        "awaiting_payment",
        "awaiting_approval",
        "confirmed",
      ])
    query = overlapping(query, "start_at", "end_at")
    if (filters.locationId) query = query.eq("location_id", filters.locationId)
    if (filters.trailerId) query = query.eq("trailer_id", filters.trailerId)

    const { data } = await query
    for (const row of data ?? []) {
      const customer = row.customers as {
        first_name: string | null
        last_name: string | null
        company_name: string | null
      } | null
      events.push({
        id: row.id,
        kind: "reservation",
        title: row.reservation_number,
        detail: displayName(customer),
        start: row.start_at,
        end: row.end_at,
        status: row.reservation_status,
        href: `/admin/reservations/${row.id}`,
        trailerId: row.trailer_id,
        trailerName: (row.trailers as { name: string } | null)?.name ?? "Trailer",
        locationId: row.location_id,
      })
    }
  }

  if (wanted.includes("rental")) {
    let query = admin
      .from("rentals")
      .select(
        "id, rental_number, status, start_at, scheduled_end_at, trailer_id, location_id, customers(first_name, last_name, company_name), trailers(name)"
      )
      .is("deleted_at", null)
      .not("status", "in", "(cancelled)")
    query = overlapping(query, "start_at", "scheduled_end_at")
    if (filters.locationId) query = query.eq("location_id", filters.locationId)
    if (filters.trailerId) query = query.eq("trailer_id", filters.trailerId)

    const { data } = await query
    for (const row of data ?? []) {
      const customer = row.customers as {
        first_name: string | null
        last_name: string | null
        company_name: string | null
      } | null
      events.push({
        id: row.id,
        kind: "rental",
        title: row.rental_number,
        detail: displayName(customer),
        start: row.start_at,
        end: row.scheduled_end_at,
        status: row.status,
        href: `/admin/rentals/${row.id}`,
        trailerId: row.trailer_id,
        trailerName: (row.trailers as { name: string } | null)?.name ?? "Trailer",
        locationId: row.location_id,
      })
    }
  }

  if (wanted.includes("block")) {
    // Operational blocks only — reservation and rental blocks are already
    // represented by their own records above, so including them would double up.
    let query = admin
      .from("trailer_availability_blocks")
      .select(
        "id, start_at, end_at, block_type, status, reason, trailer_id, trailers(name, location_id)"
      )
      .eq("status", "active")
      .not("block_type", "in", "(reservation,confirmed_rental)")
    query = overlapping(query, "start_at", "end_at")
    if (filters.trailerId) query = query.eq("trailer_id", filters.trailerId)

    const { data } = await query
    for (const row of data ?? []) {
      const trailer = row.trailers as {
        name: string
        location_id: string
      } | null
      if (filters.locationId && trailer?.location_id !== filters.locationId) {
        continue
      }
      events.push({
        id: row.id,
        kind: "block",
        title: row.block_type.replace(/_/g, " "),
        detail: row.reason ?? "",
        start: row.start_at,
        end: row.end_at,
        status: row.block_type,
        href: `/admin/trailers/${row.trailer_id}?tab=availability`,
        trailerId: row.trailer_id,
        trailerName: trailer?.name ?? "Trailer",
        locationId: trailer?.location_id ?? null,
      })
    }
  }

  return events.sort((a, b) => a.start.localeCompare(b.start))
}

function displayName(
  customer: {
    first_name: string | null
    last_name: string | null
    company_name: string | null
  } | null
): string {
  if (!customer) return "Unassigned"
  if (customer.company_name) return customer.company_name
  const name = [customer.first_name, customer.last_name]
    .filter(Boolean)
    .join(" ")
  return name || "Unnamed customer"
}
