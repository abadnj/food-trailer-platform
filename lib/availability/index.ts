import "server-only"

import { createClient } from "@/lib/supabase/server"
import { rentalWindowFromDates } from "./rental-window"

export { rangesOverlap, type DateRange } from "./overlap"
export { rentalWindowFromDates, type RentalWindow } from "./rental-window"

/**
 * Server-side availability check backed by the database function so the
 * logic cannot be bypassed or spoofed by the client.
 */
export async function isTrailerAvailable(
  trailerId: string,
  requestedStart: Date,
  requestedEnd: Date
): Promise<boolean> {
  const supabase = await createClient()

  const { data, error } = await supabase.rpc("is_trailer_available", {
    p_trailer_id: trailerId,
    p_requested_start: requestedStart.toISOString(),
    p_requested_end: requestedEnd.toISOString(),
  })

  if (error) {
    throw new Error(`Availability check failed: ${error.message}`)
  }

  return data === true
}

/**
 * Availability for a whole-day rental window expressed as dates
 * (checkout day through return day, inclusive of the return day).
 */
export async function isTrailerAvailableForDates(
  trailerId: string,
  startDate: string,
  endDate: string
): Promise<boolean> {
  const { start, end } = rentalWindowFromDates(startDate, endDate)
  return isTrailerAvailable(trailerId, start, end)
}
