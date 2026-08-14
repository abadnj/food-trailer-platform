"use client"

import * as React from "react"
import { useActionState } from "react"
import { MapPin, Plus, Trash2 } from "lucide-react"

import {
  deletePortalAddress,
  savePortalAddress,
  type PortalActionState,
} from "@/lib/portal/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import { EmptyState } from "@/components/shared/empty-state"

export interface PortalAddress {
  id: string
  label: string | null
  address_type: string
  address_line_1: string
  address_line_2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  is_primary: boolean
}

/**
 * Saved addresses.
 *
 * Editing reuses the same form as adding, keyed by address id — the server
 * scopes every write to the signed-in customer, so an id from elsewhere updates
 * nothing rather than being editable.
 */
export function PortalAddressManager({
  addresses,
}: {
  addresses: PortalAddress[]
}) {
  const [editing, setEditing] = React.useState<PortalAddress | null>(null)
  const [adding, setAdding] = React.useState(false)

  const [state, formAction, pending] = useActionState<
    PortalActionState,
    FormData
  >(savePortalAddress, {})

  const showForm = adding || editing !== null
  const current = editing

  function closeForm() {
    setEditing(null)
    setAdding(false)
  }

  return (
    <div className="space-y-6">
      {state.success && !showForm && (
        <Alert>
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      )}

      {addresses.length === 0 && !showForm ? (
        <EmptyState
          icon={MapPin}
          title="No addresses saved."
          description="Add one now, or add it when you next book a delivery."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus className="mr-1 size-4" aria-hidden />
              Add an address
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-background p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">
                    {address.label || formatType(address.address_type)}
                  </p>
                  {address.is_primary && <Badge variant="secondary">Primary</Badge>}
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {[
                    address.address_line_1,
                    address.address_line_2,
                    address.city,
                    address.state,
                    address.postal_code,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditing(address)
                    setAdding(false)
                  }}
                >
                  Edit
                </Button>
                <DeleteAddressButton addressId={address.id} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {!showForm && addresses.length > 0 && (
        <Button variant="outline" onClick={() => setAdding(true)}>
          <Plus className="mr-1 size-4" aria-hidden />
          Add another address
        </Button>
      )}

      {showForm && (
        // Remounted per address so the browser resets the fields, rather than an
        // effect syncing values into state.
        <form
          key={current?.id ?? "new"}
          action={formAction}
          className="max-w-xl space-y-4 rounded-lg border bg-muted/30 p-4"
        >
          <h2 className="font-semibold">
            {current ? "Edit address" : "Add an address"}
          </h2>
          <input type="hidden" name="address_id" value={current?.id ?? ""} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="label">
                Label{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="label"
                name="label"
                defaultValue={current?.label ?? ""}
                placeholder="Saturday market"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="address_type">Type</Label>
              <Select
                name="address_type"
                defaultValue={current?.address_type ?? "delivery"}
              >
                <SelectTrigger id="address_type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="delivery">Delivery</SelectItem>
                  <SelectItem value="event">Event</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                  <SelectItem value="home">Home</SelectItem>
                  <SelectItem value="billing">Billing</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="address_line_1">Street address</Label>
            <Input
              id="address_line_1"
              name="address_line_1"
              defaultValue={current?.address_line_1 ?? ""}
              autoComplete="address-line1"
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="address_line_2">
              Suite, unit{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="address_line_2"
              name="address_line_2"
              defaultValue={current?.address_line_2 ?? ""}
              autoComplete="address-line2"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                name="city"
                defaultValue={current?.city ?? ""}
                autoComplete="address-level2"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="state">State</Label>
              <Input
                id="state"
                name="state"
                defaultValue={current?.state ?? ""}
                autoComplete="address-level1"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="postal_code">ZIP</Label>
              <Input
                id="postal_code"
                name="postal_code"
                defaultValue={current?.postal_code ?? ""}
                autoComplete="postal-code"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="is_primary"
              defaultChecked={current?.is_primary ?? addresses.length === 0}
            />
            Use this as my main address
          </label>

          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          {/* The confirmation stays in context and the customer closes the form
              themselves. Auto-closing would mean writing state from an effect,
              which this project doesn't do — and seeing the result where you
              made the change is clearer anyway. */}
          {state.success && (
            <Alert>
              <AlertDescription>{state.success}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save address"}
            </Button>
            <Button type="button" variant="outline" onClick={closeForm}>
              {state.success ? "Done" : "Cancel"}
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

function DeleteAddressButton({ addressId }: { addressId: string }) {
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          const result = await deletePortalAddress(addressId)
          if (result.error) setError(result.error)
          setPending(false)
        }}
      >
        <Trash2 className="mr-1 size-4" aria-hidden />
        Remove
      </Button>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  )
}

function formatType(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, " ")
}
