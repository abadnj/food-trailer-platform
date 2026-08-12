export interface DateRange {
  start: Date
  end: Date
}

/**
 * Overlap check for two half-open ranges [start, end).
 *
 * A conflict exists when one range starts before the other ends AND ends
 * after the other starts. Touching ranges (one ends exactly when the other
 * starts) do not conflict — a trailer returned at noon can go out at noon.
 *
 * Kept in its own module (no `server-only`) so it is unit testable; the
 * database function public.is_trailer_available implements the same rule and
 * is the authority for real availability checks.
 */
export function rangesOverlap(a: DateRange, b: DateRange): boolean {
  return a.start < b.end && a.end > b.start
}
