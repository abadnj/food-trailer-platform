"use client"

import * as React from "react"
import { useActionState } from "react"
import { useRouter } from "next/navigation"

import {
  setReservationFulfillment,
  type ReservationActionState,
} from "@/lib/reservations/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface SavedAddress {
  id: string
  label: string | null
  address_line_1: string
  city: string | null
  state: string | null
  postal_code: string | null
}

/**
 * Pickup or delivery.
 *
 * The mileage figure is entered rather than guessed: there is no geocoding
 * integration, and inventing a road distance would produce a delivery charge
 * that looks authoritative but is not. The server re-prices from this input and
 * the configured zones, so the total shown afterwards is the real one.
 */
export function DeliveryForm({
  reservationId,
  fulfillment,
  deliveryMiles,
  addressId,
  addresses,
  pickupLocation,
  nextHref,
}: {
  reservationId: string
  fulfillment: "pickup" | "delivery"
  deliveryMiles: number | null
  addressId: string | null
  addresses: SavedAddress[]
  pickupLocation: {
    name: string
    address_line_1: string | null
    city: string | null
    state: string | null
    postal_code: string | null
  } | null
  nextHref: string
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState<
    ReservationActionState,
    FormData
  >(setReservationFulfillment, {})

  const [mode, setMode] = React.useState<"pickup" | "delivery">(fulfillment)

  // Advance only once the server confirms it saved, so a failed save cannot
  // move the customer forward.
  React.useEffect(() => {
    if (state.success) router.push(nextHref)
  }, [state.success, router, nextHref])

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="reservation_id" value={reservationId} />

      <fieldset className="space-y-3">
        <legend className="text-base font-semibold">
          How would you like to get the trailer?
        </legend>

        <label
          className={
            mode === "pickup"
              ? "flex cursor-pointer gap-3 rounded-lg border-2 border-foreground p-4"
              : "flex cursor-pointer gap-3 rounded-lg border p-4"
          }
        >
          <input
            type="radio"
            name="fulfillment"
            value="pickup"
            checked={mode === "pickup"}
            onChange={() => setMode("pickup")}
            className="mt-1"
          />
          <span className="min-w-0">
            <span className="block font-medium">I&apos;ll collect it</span>
            <span className="block text-sm text-muted-foreground">
              No delivery charge.
              {pickupLocation
                ? ` Collect from ${pickupLocation.name}${
                    pickupLocation.city ? `, ${pickupLocation.city}` : ""
                  }${pickupLocation.state ? `, ${pickupLocation.state}` : ""}.`
                : ""}
            </span>
          </span>
        </label>

        <label
          className={
            mode === "delivery"
              ? "flex cursor-pointer gap-3 rounded-lg border-2 border-foreground p-4"
              : "flex cursor-pointer gap-3 rounded-lg border p-4"
          }
        >
          <input
            type="radio"
            name="fulfillment"
            value="delivery"
            checked={mode === "delivery"}
            onChange={() => setMode("delivery")}
            className="mt-1"
          />
          <span className="min-w-0">
            <span className="block font-medium">Deliver it to me</span>
            <span className="block text-sm text-muted-foreground">
              Charged by distance from our yard, using our published delivery
              zones.
            </span>
          </span>
        </label>
      </fieldset>

      {mode === "delivery" && (
        <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
          {addresses.length > 0 && (
            <div className="grid gap-1.5">
              <Label htmlFor="address_id">Delivery address</Label>
              <Select name="address_id" defaultValue={addressId ?? undefined}>
                <SelectTrigger id="address_id">
                  <SelectValue placeholder="Choose a saved address" />
                </SelectTrigger>
                <SelectContent>
                  {addresses.map((address) => (
                    <SelectItem key={address.id} value={address.id}>
                      {address.label ? `${address.label} — ` : ""}
                      {address.address_line_1}
                      {address.city ? `, ${address.city}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                You can add or change addresses in your account.
              </p>
            </div>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="miles">Distance from our yard (miles)</Label>
            <Input
              id="miles"
              name="miles"
              type="number"
              min={1}
              max={2000}
              step="0.1"
              defaultValue={deliveryMiles ?? ""}
              required={mode === "delivery"}
            />
            <p className="text-xs text-muted-foreground">
              We don&apos;t calculate driving distance automatically yet, so
              enter your best estimate. We&apos;ll confirm the exact delivery
              charge before your rental is finalised.
            </p>
          </div>
        </div>
      )}

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  )
}
