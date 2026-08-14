import "server-only"

import { cookies } from "next/headers"

/**
 * Ownership of an in-progress reservation before sign-in.
 *
 * An anonymous visitor has no customer record, so RLS cannot identify their
 * reservation — and anon has no grant on the table at all. The browser therefore
 * needs to prove which in-progress reservation is its own.
 *
 * That proof is an httpOnly cookie holding the reservation id. The cookie is not
 * the source of truth: the reservation row is. The cookie only answers "may this
 * browser continue this reservation", and every read still re-checks server-side
 * that the reservation is genuinely in progress and unclaimed (or already this
 * user's). Because it is httpOnly it is unreadable by page scripts, and the id
 * itself is an unguessable UUID.
 *
 * Deliberately not localStorage: reservation state there would be client-owned
 * and client-editable, which is exactly what must not decide availability,
 * pricing or ownership.
 */

const COOKIE = "ftp_reservation"

/** Matches the hold window with headroom, so the cookie never outlives the row. */
const MAX_AGE_SECONDS = 60 * 60 * 6

export async function setReservationCookie(reservationId: string): Promise<void> {
  const store = await cookies()
  store.set(COOKIE, reservationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  })
}

export async function getReservationCookie(): Promise<string | null> {
  const store = await cookies()
  const value = store.get(COOKIE)?.value
  if (!value) return null

  // Only ever hand back something shaped like an id, so a tampered cookie
  // becomes "no reservation" rather than reaching a query.
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  )
    ? value
    : null
}

export async function clearReservationCookie(): Promise<void> {
  const store = await cookies()
  store.delete(COOKIE)
}
