"use client"

import { useActionState } from "react"
import Link from "next/link"
import { CalendarX } from "lucide-react"

import {
  cancelReservationHold,
  type ReservationActionState,
} from "@/lib/reservations/actions"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/**
 * Shown when the hold has lapsed against server time.
 *
 * Deliberately does not recreate a hold automatically. Silently grabbing the
 * dates again would be wrong twice over: the trailer may have been taken in the
 * meantime, and re-holding inventory without the customer asking is not a
 * decision this page gets to make. The customer re-checks availability and
 * chooses.
 */
export function ExpiredHoldNotice({ trailerSlug }: { trailerSlug: string }) {
  const [state, formAction, pending] = useActionState<
    ReservationActionState,
    FormData
  >(async () => cancelReservationHold(), {})

  return (
    <Alert variant="destructive">
      <CalendarX className="size-4" aria-hidden />
      <AlertTitle>Your reservation hold expired</AlertTitle>
      <AlertDescription>
        <div className="w-full space-y-3">
          <p>
            We only hold a trailer for a short time so it doesn&apos;t sit
            unavailable for other customers. Nothing was charged, and the dates
            may still be free.
          </p>
          {state.error && <p className="text-sm">{state.error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href={`/rentals/${trailerSlug}#availability`}>
                Check availability again
              </Link>
            </Button>
            <form action={formAction}>
              <Button type="submit" variant="outline" disabled={pending}>
                {pending ? "Clearing…" : "Start over"}
              </Button>
            </form>
            <Button variant="ghost" asChild>
              <Link href="/rentals">Browse other trailers</Link>
            </Button>
          </div>
        </div>
      </AlertDescription>
    </Alert>
  )
}
