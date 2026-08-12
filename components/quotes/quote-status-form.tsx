"use client"

import * as React from "react"
import { useActionState } from "react"
import { TriangleAlert } from "lucide-react"

import { label, selectableStatuses, type QuoteStatus } from "@/lib/quotes/status"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

import type { QuoteAdminState } from "@/app/admin/quotes/actions"

/**
 * Status and internal-notes editor.
 *
 * Only statuses reachable from the current one are offered, and a move the
 * rules flag as unusual comes back from the server needing explicit
 * confirmation before it is written.
 */
export function QuoteStatusForm({
  action,
  currentStatus,
  internalNotes,
}: {
  action: (prev: QuoteAdminState, formData: FormData) => Promise<QuoteAdminState>
  currentStatus: QuoteStatus
  internalNotes: string | null
}) {
  const [state, formAction, pending] = useActionState<QuoteAdminState, FormData>(
    action,
    {}
  )
  const formRef = React.useRef<HTMLFormElement>(null)

  const options = selectableStatuses(currentStatus)
  const confirmation = state.needsConfirmation

  function confirmTransition() {
    const form = formRef.current
    if (!form) return
    const flag = form.elements.namedItem(
      "confirm_transition"
    ) as HTMLInputElement | null
    if (flag) flag.value = "1"
    form.requestSubmit()
  }

  return (
    <form ref={formRef} action={formAction} className="grid gap-4">
      <input type="hidden" name="confirm_transition" defaultValue="" />

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.success && !confirmation && (
        <Alert>
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      )}

      {confirmation && (
        <Alert variant="destructive">
          <TriangleAlert className="size-4" aria-hidden />
          <AlertTitle>
            Confirm move from {label(confirmation.from as QuoteStatus)} to{" "}
            {label(confirmation.to as QuoteStatus)}
          </AlertTitle>
          <AlertDescription>
            <div className="w-full space-y-3">
              <p>{confirmation.reason}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={confirmTransition}
                disabled={pending}
              >
                {pending ? "Saving…" : "Yes, change the status"}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-2">
        <Label htmlFor="status">Status</Label>
        <Select name="status" defaultValue={currentStatus}>
          <SelectTrigger id="status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.status} value={option.status}>
                {label(option.status)}
                {option.guarded && " — needs confirmation"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {currentStatus === "converted" && (
          <p className="text-xs text-muted-foreground">
            Converted quotes are final. Create a new quote to make changes.
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="internal_notes">Internal notes</Label>
        <Textarea
          id="internal_notes"
          name="internal_notes"
          rows={5}
          defaultValue={internalNotes ?? ""}
          placeholder="Only visible to staff."
        />
      </div>

      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : "Save quote"}
      </Button>
    </form>
  )
}
