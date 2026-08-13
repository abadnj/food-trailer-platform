"use client"

import * as React from "react"
import { useActionState } from "react"
import { useRouter } from "next/navigation"

import {
  submitReservation,
  type ReservationActionState,
} from "@/lib/reservations/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

/**
 * Submits the reservation.
 *
 * The resulting state is decided by the server from what is actually
 * outstanding — documents, approval, deposit — so this button cannot promise a
 * confirmed booking it has no authority to grant.
 */
export function SubmitReservation({
  confirmationHref,
  outstanding,
}: {
  confirmationHref: string
  /** Plain-language list of what is still pending, for honest labelling. */
  outstanding: string[]
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState<
    ReservationActionState,
    FormData
  >(async () => submitReservation(), {})

  React.useEffect(() => {
    if (state.success) router.push(confirmationHref)
  }, [state.success, router, confirmationHref])

  return (
    <form action={formAction} className="space-y-3">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Submitting…" : "Submit reservation request"}
      </Button>

      <p className="text-xs text-muted-foreground">
        {outstanding.length > 0 ? (
          <>
            This sends your request to our team. It isn&apos;t a confirmed
            booking yet — {outstanding.join(", ")} still to complete.
          </>
        ) : (
          <>
            This sends your request to our team for final confirmation. No
            payment is taken now.
          </>
        )}
      </p>
    </form>
  )
}
