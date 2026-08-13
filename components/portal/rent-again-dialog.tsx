"use client"

import * as React from "react"
import { useActionState } from "react"
import Link from "next/link"
import { RotateCcw } from "lucide-react"

import {
  startRentAgain,
  type ReservationActionState,
} from "@/lib/reservations/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * Rent the same trailer again.
 *
 * Asks for new dates and nothing else. The old rental's dates, totals and status
 * describe something that has finished, so none of them are carried over — the
 * server recomputes availability and pricing from scratch. Everything that is
 * still true (the trailer, the customer, their delivery preference, valid
 * documents) is reused without asking again.
 */
export function RentAgainDialog({
  rentalId,
  trailerName,
  trailerSlug,
}: {
  rentalId: string
  trailerName: string
  trailerSlug: string
}) {
  const [open, setOpen] = React.useState(false)
  const [state, formAction, pending] = useActionState<
    ReservationActionState,
    FormData
  >(startRentAgain, {})

  const today = new Date().toISOString().slice(0, 10)
  // A conflict means the trailer is taken for those dates, which is a normal
  // outcome rather than an error — offer the alternatives alongside the message.
  const unavailable = state.error?.includes("no longer available") ?? false

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <RotateCcw className="mr-1 size-4" aria-hidden />
          Rent this trailer again
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rent {trailerName} again</DialogTitle>
          <DialogDescription>
            Choose new dates. We&apos;ll reuse your details and any approved
            documents that are still valid.
          </DialogDescription>
        </DialogHeader>

        <form action={formAction} className="space-y-4">
          <input type="hidden" name="rental_id" value={rentalId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor={`again-start-${rentalId}`}>Start date</Label>
              <Input
                id={`again-start-${rentalId}`}
                name="start_date"
                type="date"
                min={today}
                required
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor={`again-end-${rentalId}`}>Return date</Label>
              <Input
                id={`again-end-${rentalId}`}
                name="end_date"
                type="date"
                min={today}
                required
              />
            </div>
          </div>

          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>
                <div className="w-full space-y-2">
                  <p>{state.error}</p>
                  {unavailable && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/rentals/${trailerSlug}#availability`}>
                          Check other dates
                        </Link>
                      </Button>
                      <Button size="sm" variant="ghost" asChild>
                        <Link href="/rentals">Browse similar trailers</Link>
                      </Button>
                    </div>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Checking availability…" : "Hold these dates"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
