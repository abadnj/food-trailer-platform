"use client"

import { useActionState } from "react"

import {
  updateRentalNotes,
  type AdminRentalState,
} from "@/app/admin/rentals/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/**
 * Rental notes.
 *
 * The two fields are labelled by who can see them, because the difference
 * matters: customer notes appear in the portal, internal notes never leave the
 * admin. Mixing them up is how an internal remark ends up in front of a customer.
 */
export function RentalNotesForm({
  rentalId,
  customerNotes,
  internalNotes,
}: {
  rentalId: string
  customerNotes: string | null
  internalNotes: string | null
}) {
  const [state, formAction, pending] = useActionState<
    AdminRentalState,
    FormData
  >(updateRentalNotes, {})

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="rental_id" value={rentalId} />

      <div className="grid gap-1.5">
        <Label htmlFor="customer_notes">Customer-visible notes</Label>
        <Textarea
          id="customer_notes"
          name="customer_notes"
          rows={4}
          defaultValue={customerNotes ?? ""}
          placeholder="Anything the customer should see about this rental."
        />
        <p className="text-xs text-muted-foreground">
          Shown to the customer in their portal.
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="internal_notes">Internal notes</Label>
        <Textarea
          id="internal_notes"
          name="internal_notes"
          rows={4}
          defaultValue={internalNotes ?? ""}
          placeholder="Staff-only context."
        />
        <p className="text-xs text-muted-foreground">
          Never shown to the customer.
        </p>
      </div>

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

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save notes"}
      </Button>
    </form>
  )
}
