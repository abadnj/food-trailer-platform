"use client"

import { useActionState } from "react"
import { CalendarPlus } from "lucide-react"

import {
  startReservation,
  type ReservationActionState,
} from "@/lib/reservations/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/**
 * Starts a real reservation.
 *
 * Submits only the trailer and the two dates. Availability and price are decided
 * again on the server by the atomic hold RPC and the pricing engine, so the
 * figures shown on the page beforehand are an estimate for the customer's
 * benefit and carry no authority. Nothing is held until this is pressed.
 */
export function ReserveButton({
  trailerId,
  startDate,
  endDate,
}: {
  trailerId: string
  startDate: string
  endDate: string
}) {
  const [state, formAction, pending] = useActionState<
    ReservationActionState,
    FormData
  >(startReservation, {})

  return (
    <form action={formAction} className="w-full space-y-2">
      <input type="hidden" name="trailer_id" value={trailerId} />
      <input type="hidden" name="start_date" value={startDate} />
      <input type="hidden" name="end_date" value={endDate} />

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" className="w-full" disabled={pending}>
        <CalendarPlus className="mr-1 size-4" aria-hidden />
        {pending ? "Holding these dates…" : "Reserve This Trailer"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        We&apos;ll hold these dates for you while you finish your booking.
      </p>
    </form>
  )
}
