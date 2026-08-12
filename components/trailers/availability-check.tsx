"use client"

import { useActionState } from "react"
import { CalendarCheck, CalendarX } from "lucide-react"

import { formatCurrency } from "@/lib/utils/format"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import {
  checkAvailability,
  type AvailabilityCheckState,
} from "@/app/(public)/rentals/[slug]/actions"

/**
 * Availability + price estimate. Both are computed server-side; this form
 * only collects dates and renders the result.
 */
export function AvailabilityCheck({
  trailerId,
  minimumRentalDays,
}: {
  trailerId: string
  minimumRentalDays: number
}) {
  const [state, formAction, pending] = useActionState<
    AvailabilityCheckState,
    FormData
  >(checkAvailability, {})

  const today = new Date().toISOString().slice(0, 10)

  return (
    <form action={formAction} className="grid gap-4">
      <input type="hidden" name="trailer_id" value={trailerId} />
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="start_date">Start date</Label>
          <Input id="start_date" name="start_date" type="date" min={today} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="end_date">End date</Label>
          <Input id="end_date" name="end_date" type="date" min={today} required />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Minimum rental: {minimumRentalDays}{" "}
        {minimumRentalDays === 1 ? "day" : "days"}
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Checking…" : "Check availability"}
      </Button>

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      {state.result && (
        <Alert variant={state.result.available ? "default" : "destructive"}>
          {state.result.available ? (
            <CalendarCheck className="size-4" aria-hidden />
          ) : (
            <CalendarX className="size-4" aria-hidden />
          )}
          <AlertTitle>
            {state.result.available ? "Available for your dates" : "Not available"}
          </AlertTitle>
          <AlertDescription>
            {state.result.available ? (
              <div className="w-full space-y-2">
                <p>
                  {state.result.rentalDays}-day rental
                  {state.result.baseDescription
                    ? ` (${state.result.baseDescription})`
                    : ""}
                  .
                </p>
                <dl className="w-full space-y-1 text-sm">
                  <div className="flex justify-between">
                    <dt>Rental subtotal</dt>
                    <dd>{formatCurrency(state.result.subtotal)}</dd>
                  </div>
                  {state.result.fees.map((fee) => (
                    <div key={fee.code} className="flex justify-between">
                      <dt>{fee.name}</dt>
                      <dd>{formatCurrency(fee.amount)}</dd>
                    </div>
                  ))}
                  {state.result.depositAmount > 0 && (
                    <div className="flex justify-between">
                      <dt>Security deposit (refundable)</dt>
                      <dd>{formatCurrency(state.result.depositAmount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t pt-1 font-semibold">
                    <dt>Estimated total</dt>
                    <dd>{formatCurrency(state.result.total)}</dd>
                  </div>
                </dl>
                <p className="text-xs">
                  Estimate only — taxes, delivery and add-ons are confirmed on
                  your written quote.
                </p>
              </div>
            ) : (
              <p>
                This trailer is booked for part of that range. Try different
                dates, or request a quote and we&apos;ll suggest alternatives.
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}
    </form>
  )
}
