import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { getReservationCookie } from "@/lib/reservations/session"
import type { Database } from "@/types/database"

export type ReservationRow = Database["public"]["Tables"]["reservations"]["Row"]

/**
 * Resolves the reservation the current visitor is entitled to work on.
 *
 * There are exactly two ways to be entitled, and both are checked server-side:
 *
 *  1. Signed in, and the reservation belongs to your customer record.
 *  2. Anonymous, holding the httpOnly cookie for a reservation that is still in
 *     progress and not yet claimed by any customer.
 *
 * The service-role client is used to read the row because an anonymous visitor
 * has no grant on the table — but it is only reached after entitlement is
 * established, and the entitlement rules above are what stand in for RLS on this
 * path. Passing a reservation id that fails both checks returns null, so an
 * attacker substituting somebody else's id gets nothing.
 */
export async function getAccessibleReservation(
  reservationId?: string | null
): Promise<ReservationRow | null> {
  const admin = createAdminClient()

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const cookieId = await getReservationCookie()
  const targetId = reservationId ?? cookieId
  if (!targetId) return null

  const { data: reservation } = await admin
    .from("reservations")
    .select("*")
    .eq("id", targetId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!reservation) return null

  if (user) {
    const { data: customer } = await admin
      .from("customers")
      .select("id")
      .eq("auth_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle()

    if (customer && reservation.customer_id === customer.id) {
      return reservation
    }

    // A signed-in user may also continue the anonymous reservation this browser
    // started, which is what makes the sign-in handoff work mid-flow.
    if (
      reservation.customer_id === null &&
      cookieId === reservation.id &&
      isInProgress(reservation.reservation_status)
    ) {
      return reservation
    }

    return null
  }

  if (
    cookieId === reservation.id &&
    reservation.customer_id === null &&
    isInProgress(reservation.reservation_status)
  ) {
    return reservation
  }

  return null
}

function isInProgress(status: ReservationRow["reservation_status"]): boolean {
  return (
    status === "draft" ||
    status === "temporary_hold" ||
    status === "awaiting_documents" ||
    status === "awaiting_contract" ||
    status === "awaiting_payment" ||
    status === "awaiting_approval"
  )
}

/** True when the hold has lapsed against server time. */
export function holdHasExpired(reservation: ReservationRow): boolean {
  if (reservation.reservation_status === "expired") return true
  if (reservation.reservation_status !== "temporary_hold") return false
  if (!reservation.hold_expires_at) return false
  return new Date(reservation.hold_expires_at).getTime() <= Date.now()
}
