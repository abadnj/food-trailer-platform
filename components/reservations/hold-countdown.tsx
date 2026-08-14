"use client"

import * as React from "react"
import { Clock } from "lucide-react"

/**
 * Countdown to the hold expiry.
 *
 * Presentation only. The authoritative expiry is `hold_expires_at` in the
 * database, evaluated server-side on every action — this timer reaching zero
 * releases nothing, and a customer who pauses their clock or edits it gains
 * nothing. Reaching zero simply tells the page to stop offering progress and ask
 * the server, which is where the real answer lives.
 */
export function HoldCountdown({
  expiresAt,
  onExpired,
}: {
  expiresAt: string
  /** Rendered instead of the timer once the deadline has passed. */
  onExpired?: React.ReactNode
}) {
  const deadline = React.useMemo(
    () => new Date(expiresAt).getTime(),
    [expiresAt]
  )

  // Derived during render from a ticking clock rather than mirrored into state,
  // so there is no effect writing state on every second.
  const [now, setNow] = React.useState<number>(() => Date.now())

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const remaining = Math.max(0, deadline - now)
  const expired = remaining <= 0

  if (expired) {
    return (
      <>
        {onExpired ?? (
          <span className="text-sm font-medium text-destructive">
            Hold expired
          </span>
        )}
      </>
    )
  }

  const totalSeconds = Math.floor(remaining / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const urgent = totalSeconds <= 120

  return (
    <span
      className={
        urgent
          ? "inline-flex items-center gap-1.5 text-sm font-medium text-destructive"
          : "inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground"
      }
      // Announce the remaining time without reading out every single second.
      aria-live={urgent ? "polite" : "off"}
    >
      <Clock className="size-4" aria-hidden />
      <span>
        {minutes}:{String(seconds).padStart(2, "0")} left to complete
      </span>
    </span>
  )
}
