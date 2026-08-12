"use client"

import * as React from "react"
import { useActionState } from "react"
import { MapPin, Pencil, Plus, Star, Trash2, X } from "lucide-react"

import { formatEnumLabel } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { EmptyState } from "@/components/shared/empty-state"
import type { CustomerAddress } from "@/types/domain"

import type { CustomerRelatedState } from "@/app/admin/customers/relations-actions"

const ADDRESS_TYPES = [
  "billing",
  "delivery",
  "business",
  "home",
  "event",
  "other",
] as const

function AddressFields({ address }: { address?: CustomerAddress }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor={`address_type-${address?.id ?? "new"}`}>Type</Label>
          <Select
            name="address_type"
            defaultValue={address?.address_type ?? "other"}
          >
            <SelectTrigger id={`address_type-${address?.id ?? "new"}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ADDRESS_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {formatEnumLabel(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`label-${address?.id ?? "new"}`}>Label</Label>
          <Input
            id={`label-${address?.id ?? "new"}`}
            name="label"
            placeholder="e.g. Commissary"
            defaultValue={address?.label ?? ""}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`address_line_1-${address?.id ?? "new"}`}>
          Address line 1 *
        </Label>
        <Input
          id={`address_line_1-${address?.id ?? "new"}`}
          name="address_line_1"
          defaultValue={address?.address_line_1 ?? ""}
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`address_line_2-${address?.id ?? "new"}`}>
          Address line 2
        </Label>
        <Input
          id={`address_line_2-${address?.id ?? "new"}`}
          name="address_line_2"
          defaultValue={address?.address_line_2 ?? ""}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-2">
          <Label htmlFor={`city-${address?.id ?? "new"}`}>City</Label>
          <Input
            id={`city-${address?.id ?? "new"}`}
            name="city"
            defaultValue={address?.city ?? ""}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`state-${address?.id ?? "new"}`}>State</Label>
          <Input
            id={`state-${address?.id ?? "new"}`}
            name="state"
            defaultValue={address?.state ?? ""}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`postal_code-${address?.id ?? "new"}`}>
            Postal code
          </Label>
          <Input
            id={`postal_code-${address?.id ?? "new"}`}
            name="postal_code"
            defaultValue={address?.postal_code ?? ""}
          />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Checkbox
          id={`is_primary-${address?.id ?? "new"}`}
          name="is_primary"
          defaultChecked={address?.is_primary ?? false}
        />
        <Label htmlFor={`is_primary-${address?.id ?? "new"}`} className="font-normal">
          Primary address
        </Label>
      </div>
    </>
  )
}

function AddForm({
  action,
}: {
  action: (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
}) {
  const [open, setOpen] = React.useState(false)
  const [state, formAction, pending] = useActionState<
    CustomerRelatedState,
    FormData
  >(action, {})

  // Close and clear on success by remounting via key, without an effect.
  const [seen, setSeen] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seen) {
    setSeen(state)
    if (state.success) {
      setOpen(false)
      setResetKey((key) => key + 1)
    }
  }

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="justify-self-start"
      >
        <Plus className="mr-1 size-4" aria-hidden />
        Add address
      </Button>
    )
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">New address</CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
          aria-label="Close address form"
        >
          <X className="size-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent>
        <form key={resetKey} action={formAction} className="grid gap-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <AddressFields />
          <Button type="submit" disabled={pending} className="justify-self-start">
            {pending ? "Saving…" : "Save address"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function EditForm({
  address,
  action,
  onDone,
}: {
  address: CustomerAddress
  action: (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
  onDone: () => void
}) {
  const [state, formAction, pending] = useActionState<
    CustomerRelatedState,
    FormData
  >(action, {})

  const [seen, setSeen] = React.useState(state)
  if (state !== seen) {
    setSeen(state)
    if (state.success) onDone()
  }

  return (
    <form action={formAction} className="grid gap-4">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <AddressFields address={address} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

export function AddressManager({
  addresses,
  addAction,
  updateAction,
  setPrimaryAction,
  removeAction,
  canEdit,
}: {
  addresses: CustomerAddress[]
  addAction: (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
  updateAction: (
    addressId: string
  ) => (
    prev: CustomerRelatedState,
    formData: FormData
  ) => Promise<CustomerRelatedState>
  setPrimaryAction: (addressId: string) => () => Promise<void>
  removeAction: (addressId: string) => () => Promise<void>
  canEdit: boolean
}) {
  const [editingId, setEditingId] = React.useState<string | null>(null)

  const ordered = [...addresses].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary)
  )

  return (
    <div className="grid gap-6">
      {canEdit && <AddForm action={addAction} />}

      {ordered.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {ordered.map((address) => (
            <li key={address.id}>
              <Card>
                <CardHeader className="flex-row items-start justify-between space-y-0">
                  <CardTitle className="text-base">
                    {address.label ?? formatEnumLabel(address.address_type)}
                    {address.is_primary && (
                      <Badge className="ml-2 align-middle">Primary</Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {editingId === address.id ? (
                    <EditForm
                      address={address}
                      action={updateAction(address.id)}
                      onDone={() => setEditingId(null)}
                    />
                  ) : (
                    <>
                      <address className="flex gap-2 text-sm not-italic leading-relaxed text-muted-foreground">
                        <MapPin
                          className="mt-0.5 size-4 shrink-0 text-orange-600"
                          aria-hidden
                        />
                        <span>
                          {address.address_line_1}
                          {address.address_line_2 && (
                            <>
                              <br />
                              {address.address_line_2}
                            </>
                          )}
                          <br />
                          {[address.city, address.state, address.postal_code]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                      </address>

                      {canEdit && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingId(address.id)}
                          >
                            <Pencil className="mr-1 size-3.5" aria-hidden />
                            Edit
                          </Button>
                          {!address.is_primary && (
                            <ConfirmAction
                              action={setPrimaryAction(address.id)}
                              title="Make this the primary address?"
                              description="The current primary address will be demoted. This is recorded in the customer's activity."
                              confirmLabel="Make primary"
                              triggerIcon={<Star className="mr-1 size-3.5" aria-hidden />}
                              triggerLabel="Make primary"
                            />
                          )}
                          <ConfirmAction
                            action={removeAction(address.id)}
                            title="Remove this address?"
                            description="The address will be deleted from this customer. Quotes and rentals already referencing it keep their own copies of the details."
                            confirmLabel="Remove address"
                            destructive
                            variant="ghost"
                            className="ml-auto text-red-600 hover:text-red-700"
                            triggerIcon={<Trash2 className="size-3.5" aria-hidden />}
                            srLabel="Remove address"
                          />
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={MapPin}
          title="No addresses on file."
          description={
            canEdit
              ? "Add a billing or delivery address so quotes and deliveries have somewhere to go."
              : "Addresses added to this customer will appear here."
          }
        />
      )}
    </div>
  )
}
