import type { Database } from "@/types/database"

export type QuoteStatus = Database["public"]["Enums"]["quote_status"]

export const QUOTE_STATUSES: QuoteStatus[] = [
  "draft",
  "requested",
  "preparing",
  "sent",
  "viewed",
  "accepted",
  "rejected",
  "expired",
  "converted",
]

/**
 * Forward moves that need no explanation. Anything reachable here is the
 * normal path a quote travels.
 */
const NATURAL_TRANSITIONS: Record<QuoteStatus, QuoteStatus[]> = {
  draft: ["requested", "preparing", "sent"],
  requested: ["preparing", "sent", "rejected"],
  preparing: ["sent", "rejected"],
  sent: ["viewed", "accepted", "rejected", "expired"],
  viewed: ["accepted", "rejected", "expired"],
  accepted: ["converted"],
  rejected: [],
  expired: [],
  // Converted is the end of a quote's life: a reservation now owns the story.
  converted: [],
}

/**
 * Moves that are legitimate but unusual — reopening a rejected quote, pulling a
 * sent quote back to preparing. Allowed, but the UI must make the operator
 * confirm rather than letting a stray click rewrite history.
 */
const GUARDED_TRANSITIONS: Record<QuoteStatus, QuoteStatus[]> = {
  draft: [],
  requested: ["draft"],
  preparing: ["draft", "requested"],
  sent: ["draft", "preparing"],
  viewed: ["preparing", "sent"],
  accepted: ["draft", "preparing", "sent", "rejected"],
  rejected: ["preparing", "sent"],
  expired: ["preparing", "sent"],
  converted: [],
}

export type TransitionVerdict =
  | { kind: "unchanged" }
  | { kind: "allowed" }
  | { kind: "needs_confirmation"; reason: string }
  | { kind: "blocked"; reason: string }

/**
 * Classifies a status change. The caller decides what to do with a
 * `needs_confirmation` verdict; `blocked` must never be written.
 */
export function classifyTransition(
  from: QuoteStatus,
  to: QuoteStatus
): TransitionVerdict {
  if (from === to) return { kind: "unchanged" }

  if (NATURAL_TRANSITIONS[from]?.includes(to)) {
    return { kind: "allowed" }
  }

  if (GUARDED_TRANSITIONS[from]?.includes(to)) {
    return {
      kind: "needs_confirmation",
      reason: describeGuardedTransition(from, to),
    }
  }

  if (from === "converted") {
    return {
      kind: "blocked",
      reason:
        "This quote has already been converted. Reopening it would detach it from the work it created — start a new quote instead.",
    }
  }

  return {
    kind: "blocked",
    reason: `A quote cannot move from ${label(from)} to ${label(to)}.`,
  }
}

function describeGuardedTransition(from: QuoteStatus, to: QuoteStatus): string {
  if (from === "accepted") {
    return `This quote was already accepted by the customer. Moving it back to ${label(to)} discards that acceptance — only do this if the customer withdrew or the quote was accepted in error.`
  }
  if (from === "rejected" || from === "expired") {
    return `This quote was ${label(from).toLowerCase()}. Reopening it to ${label(to)} makes it active again — make sure the customer expects that.`
  }
  return `Moving from ${label(from)} back to ${label(to)} reverses the quote's progress. The change is recorded in the audit log.`
}

export function label(status: QuoteStatus): string {
  return status
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

/** Statuses the UI should offer from the current one, excluding blocked moves. */
export function selectableStatuses(from: QuoteStatus): {
  status: QuoteStatus
  guarded: boolean
}[] {
  return QUOTE_STATUSES.filter((status) => {
    if (status === from) return true
    return classifyTransition(from, status).kind !== "blocked"
  }).map((status) => ({
    status,
    guarded:
      status !== from &&
      classifyTransition(from, status).kind === "needs_confirmation",
  }))
}
