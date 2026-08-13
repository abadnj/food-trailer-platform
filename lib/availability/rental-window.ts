/**
 * Converts a whole-day rental window (two `YYYY-MM-DD` dates) into the absolute
 * instants used to query availability.
 *
 * The day boundaries are anchored to UTC explicitly. `new Date("2026-09-01T00:00:00")`
 * — with no zone suffix — is parsed in the *server's* local timezone, so the same
 * requested dates produced different instants on a developer machine than on a
 * UTC host, and availability could disagree between environments. Anchoring to
 * UTC makes the answer deterministic everywhere and matches what a UTC
 * production host already computed.
 *
 * Note for Phase 2: once real reservations exist, "a day" should be resolved in
 * the location's own timezone rather than UTC, because a Chicago rental day does
 * not start at midnight UTC. That needs booking semantics to be defined first,
 * so Phase 1 deliberately keeps one consistent anchor instead of guessing.
 */
export interface RentalWindow {
  start: Date
  end: Date
}

export function rentalWindowFromDates(
  startDate: string,
  endDate: string
): RentalWindow {
  return {
    start: new Date(`${startDate}T00:00:00.000Z`),
    // The trailer is occupied through the end of the return day.
    end: new Date(`${endDate}T23:59:59.999Z`),
  }
}
