"use client"

import { useActionState } from "react"
import Link from "next/link"
import { CalendarCheck, CalendarX, Info } from "lucide-react"

import { formatCurrency } from "@/lib/utils/format"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import {
  checkAvailability,
  type AvailabilityCheckState,
} from "@/app/(public)/rentals/[slug]/actions"
import { ReserveButton } from "@/components/trailers/reserve-button"

/**
 * Date-range availability check with an estimated price.
 *
 * Both the availability answer and the estimate are produced server-side —
 * availability by the database function, pricing by the pricing engine — so
 * neither can be influenced from the browser. Results are never cached,
 * because a stale answer would advertise a trailer that has since been booked.
 */
export function AvailabilityChecker({
  trailerId,
  trailerSlug,
  minimumRentalDays,
  categoryHref,
  canReserve = false,
}: {
  trailerId: string
  trailerSlug: string
  minimumRentalDays: number
  /** Where "browse similar trailers" should lead. */
  categoryHref: string
  /**
   * Whether this trailer may be reserved at all. Decided by the server-rendered
   * page from the trailer row; the reservation RPC re-checks it regardless.
   */
  canReserve?: boolean
}) {
  const [state, formAction, pending] = useActionState<
    AvailabilityCheckState,
    FormData
  >(checkAvailability, {})

  const today = new Date().toISOString().slice(0, 10)
  const result = state.result

  return (
    <div className="grid gap-4">
      <form action={formAction} className="grid gap-4">
        <input type="hidden" name="trailer_id" value={trailerId} />
        <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="start_date">Start date</Label>
            <Input
              id="start_date"
              name="start_date"
              type="date"
              min={today}
              defaultValue={state.submitted?.startDate ?? ""}
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="end_date">End date</Label>
            <Input
              id="end_date"
              name="end_date"
              type="date"
              min={today}
              defaultValue={state.submitted?.endDate ?? ""}
              required
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Minimum rental: {minimumRentalDays}{" "}
          {minimumRentalDays === 1 ? "day" : "days"}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? "Checking…" : "Check Availability"}
        </Button>
      </form>

      <div aria-live="polite" aria-atomic="true">
        {state.error && (
          <Alert variant="destructive">
            <Info className="size-4" aria-hidden />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {result?.available && (
          <Alert>
            <CalendarCheck className="size-4" aria-hidden />
            <AlertTitle>Available for your selected dates</AlertTitle>
            <AlertDescription>
              <div className="w-full space-y-3">
                <p>
                  {result.rentalDays}-day rental
                  {result.baseDescription ? ` (${result.baseDescription})` : ""}.
                </p>

                <div className="w-full rounded-md border bg-background p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Estimated Rental Price
                  </p>
                  <dl className="mt-2 w-full space-y-1 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt>Rental subtotal</dt>
                      <dd>{formatCurrency(result.subtotal)}</dd>
                    </div>
                    {result.fees.map((fee) => (
                      <div key={fee.code} className="flex justify-between gap-4">
                        <dt>{fee.name}</dt>
                        <dd>{formatCurrency(fee.amount)}</dd>
                      </div>
                    ))}
                    {result.depositAmount > 0 && (
                      <div className="flex justify-between gap-4">
                        <dt>Security deposit (refundable)</dt>
                        <dd>{formatCurrency(result.depositAmount)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-4 border-t pt-1 font-semibold">
                      <dt>Estimated total</dt>
                      <dd>{formatCurrency(result.total)}</dd>
                    </div>
                  </dl>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Estimate only — not an invoice. Taxes, delivery and add-ons
                    are confirmed on your written quote.
                  </p>
                </div>

                {/* Reserving holds the dates now; requesting a quote does not.
                    Both remain available, since not every customer is ready to
                    commit at this point. */}
                {canReserve && (
                  <ReserveButton
                    trailerId={trailerId}
                    startDate={result.startDate}
                    endDate={result.endDate}
                  />
                )}

                <Button asChild variant="outline" className="w-full">
                  <Link
                    href={`/quote?type=rental&trailer=${trailerId}&start=${result.startDate}&end=${result.endDate}`}
                  >
                    Request a Written Quote
                  </Link>
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {result && !result.available && (
          <Alert variant="destructive">
            <CalendarX className="size-4" aria-hidden />
            <AlertTitle>
              This trailer isn&apos;t available for those dates.
            </AlertTitle>
            <AlertDescription>
              <div className="w-full space-y-3">
                <p>
                  Try a different date range, or take a look at similar trailers
                  that may be free.
                </p>
                <div className="flex w-full flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const field =
                        document.querySelector<HTMLInputElement>("#start_date")
                      field?.focus()
                      field?.showPicker?.()
                    }}
                  >
                    Change dates
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={categoryHref}>Browse similar trailers</Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/quote?type=rental&trailer=${trailerId}`}>
                      Ask about other dates
                    </Link>
                  </Button>
                </div>
                <span className="sr-only">Trailer {trailerSlug}</span>
              </div>
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  )
}
