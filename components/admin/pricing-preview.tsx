"use client"

import { useActionState } from "react"
import { Calculator, Info, TriangleAlert } from "lucide-react"

import { formatCurrency } from "@/lib/utils/format"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  previewPricing,
  type PricingPreviewState,
} from "@/app/admin/pricing/preview-actions"

/**
 * Internal pricing preview. Runs the same server-side pricing engine the public
 * site uses, so an operator quoting over the phone sees exactly what a customer
 * would see online.
 */
export function PricingPreview({
  trailers,
  deliveryZones,
}: {
  trailers: { id: string; name: string; unit_number: string }[]
  deliveryZones: { id: string; name: string }[]
}) {
  const [state, formAction, pending] = useActionState<
    PricingPreviewState,
    FormData
  >(previewPricing, {})

  const today = new Date().toISOString().slice(0, 10)
  const result = state.result

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pricing preview</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="preview-trailer">Trailer *</Label>
              <Select name="trailer_id" required>
                <SelectTrigger id="preview-trailer" className="w-full">
                  <SelectValue placeholder="Select a trailer" />
                </SelectTrigger>
                <SelectContent>
                  {trailers.map((trailer) => (
                    <SelectItem key={trailer.id} value={trailer.id}>
                      {trailer.unit_number} — {trailer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="preview-start">Start date *</Label>
                <Input
                  id="preview-start"
                  name="start_date"
                  type="date"
                  min={today}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="preview-end">End date *</Label>
                <Input
                  id="preview-end"
                  name="end_date"
                  type="date"
                  min={today}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="preview-zone">Delivery zone</Label>
                <Select name="delivery_zone_id">
                  <SelectTrigger id="preview-zone" className="w-full">
                    <SelectValue placeholder="No delivery" />
                  </SelectTrigger>
                  <SelectContent>
                    {deliveryZones.map((zone) => (
                      <SelectItem key={zone.id} value={zone.id}>
                        {zone.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="preview-mileage">Mileage estimate</Label>
                <Input
                  id="preview-mileage"
                  name="mileage"
                  type="number"
                  min={0}
                  step="1"
                  placeholder="Miles one way"
                />
              </div>
            </div>

            <Button type="submit" disabled={pending} className="justify-self-start">
              <Calculator className="mr-1 size-4" aria-hidden />
              {pending ? "Calculating…" : "Calculate"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div aria-live="polite">
        {state.error && (
          <Alert variant="destructive">
            <Info className="size-4" aria-hidden />
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                Internal Estimate
                <Badge variant="outline" className="font-normal">
                  Not a customer quote
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {result.trailerName} · {result.rentalDays}-day rental
                {result.baseDescription ? ` (${result.baseDescription})` : ""}
              </p>

              {result.belowMinimum && (
                <Alert variant="destructive">
                  <TriangleAlert className="size-4" aria-hidden />
                  <AlertTitle>Below minimum rental</AlertTitle>
                  <AlertDescription>
                    This trailer has a {result.minimumRentalDays}-day minimum.
                    The figures below are still calculated, but a customer
                    couldn&apos;t book this duration online.
                  </AlertDescription>
                </Alert>
              )}

              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Base rate</dt>
                  <dd>{formatCurrency(result.baseSubtotal)}</dd>
                </div>

                {result.appliedRules.length > 0 ? (
                  result.appliedRules.map((rule) => (
                    <div key={rule.id} className="flex justify-between gap-4">
                      <dt className="min-w-0 truncate text-muted-foreground">
                        {rule.name}
                      </dt>
                      <dd
                        className={
                          rule.amount < 0 ? "text-emerald-700" : undefined
                        }
                      >
                        {rule.amount < 0 ? "−" : "+"}
                        {formatCurrency(Math.abs(rule.amount))}
                      </dd>
                    </div>
                  ))
                ) : (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Pricing rules</dt>
                    <dd className="text-muted-foreground">None applied</dd>
                  </div>
                )}

                <div className="flex justify-between gap-4 border-t pt-1.5 font-medium">
                  <dt>Rental subtotal</dt>
                  <dd>{formatCurrency(result.subtotal)}</dd>
                </div>

                {result.fees.map((fee) => (
                  <div key={fee.code + fee.name} className="flex justify-between gap-4">
                    <dt className="min-w-0 truncate text-muted-foreground">
                      {fee.name}
                    </dt>
                    <dd>{formatCurrency(fee.amount)}</dd>
                  </div>
                ))}

                {result.depositAmount > 0 && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">
                      Deposit (refundable)
                    </dt>
                    <dd>{formatCurrency(result.depositAmount)}</dd>
                  </div>
                )}

                <div className="flex justify-between gap-4 border-t pt-1.5 text-base font-semibold">
                  <dt>Estimated total</dt>
                  <dd>{formatCurrency(result.total)}</dd>
                </div>
              </dl>

              <p className="text-xs text-muted-foreground">
                Calculated by the same server-side pricing engine the public site
                uses. Taxes are not included. Use this to sanity-check rules and
                quote over the phone — it does not create a quote record.
              </p>
            </CardContent>
          </Card>
        )}

        {!result && !state.error && (
          <Card className="border-dashed">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Pick a trailer and dates to see how the current rules price it.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
