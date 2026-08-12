"use client"

import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import type { TrailerFormState } from "@/app/admin/trailers/actions"

export interface TrailerRates {
  daily_rate: number | null
  weekly_rate: number | null
  monthly_rate: number | null
  security_deposit: number | null
  cleaning_fee: number | null
  mileage_rate: number | null
  sale_price: number | null
  replacement_value: number | null
  minimum_rental_days: number
}

function MoneyField({
  id,
  label,
  value,
  hint,
}: {
  id: string
  label: string
  value: number | null
  hint?: string
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        type="number"
        step="0.01"
        min="0"
        defaultValue={value != null ? Number(value) : ""}
        placeholder="Not set"
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/**
 * Inline rate editing on the trailer's Pricing tab.
 *
 * These are the published base rates. Seasonal, weekend and duration
 * adjustments live in Pricing rules and are applied on top by the pricing
 * engine at quote time.
 */
export function TrailerPricingForm({
  action,
  rates,
  canEdit,
}: {
  action: (prev: TrailerFormState, formData: FormData) => Promise<TrailerFormState>
  rates: TrailerRates
  canEdit: boolean
}) {
  const [state, formAction, pending] = useActionState<TrailerFormState, FormData>(
    action,
    {}
  )

  return (
    <form action={formAction} className="grid gap-5">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.success && (
        <Alert>
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      )}

      <fieldset disabled={!canEdit} className="grid gap-5">
        <legend className="sr-only">Trailer rates</legend>

        <div className="grid gap-5 sm:grid-cols-3">
          <MoneyField id="daily_rate" label="Daily rate" value={rates.daily_rate} />
          <MoneyField id="weekly_rate" label="Weekly rate" value={rates.weekly_rate} />
          <MoneyField
            id="monthly_rate"
            label="Monthly rate"
            value={rates.monthly_rate}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <MoneyField
            id="security_deposit"
            label="Security deposit"
            value={rates.security_deposit}
            hint="Refundable"
          />
          <MoneyField
            id="cleaning_fee"
            label="Cleaning fee"
            value={rates.cleaning_fee}
          />
          <MoneyField
            id="mileage_rate"
            label="Mileage rate"
            value={rates.mileage_rate}
            hint="Per mile"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <MoneyField id="sale_price" label="Sale price" value={rates.sale_price} />
          <MoneyField
            id="replacement_value"
            label="Replacement value"
            value={rates.replacement_value}
            hint="Internal — never shown publicly"
          />
          <div className="grid gap-2">
            <Label htmlFor="minimum_rental_days">Minimum rental days</Label>
            <Input
              id="minimum_rental_days"
              name="minimum_rental_days"
              type="number"
              min="1"
              step="1"
              defaultValue={rates.minimum_rental_days}
            />
          </div>
        </div>
      </fieldset>

      {canEdit && (
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Saving…" : "Save rates"}
        </Button>
      )}

      <p className="text-xs text-muted-foreground">
        Leave a field blank to leave that rate unpublished. Seasonal, weekend and
        long-term adjustments are configured in Pricing rules and applied on top
        of these by the pricing engine.
      </p>
    </form>
  )
}
