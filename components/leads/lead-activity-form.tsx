"use client"

import * as React from "react"
import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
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

import type { LeadFormState } from "@/app/admin/leads/actions"

export function LeadActivityForm({
  action,
}: {
  action: (prev: LeadFormState, formData: FormData) => Promise<LeadFormState>
}) {
  const [state, formAction, pending] = useActionState<LeadFormState, FormData>(
    action,
    {}
  )

  // Remounting the form on success clears the note field.
  const [seenState, setSeenState] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seenState) {
    setSeenState(state)
    if (state.success) setResetKey((key) => key + 1)
  }

  return (
    <form key={resetKey} action={formAction} className="grid gap-3">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-2">
        <Label htmlFor="activity_type">Activity type</Label>
        <Select name="activity_type" defaultValue="note">
          <SelectTrigger id="activity_type" className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="note">Note</SelectItem>
            <SelectItem value="call">Call</SelectItem>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="sms">SMS</SelectItem>
            <SelectItem value="follow_up">Follow-up</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" rows={3} required />
      </div>
      <Button type="submit" size="sm" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : "Add activity"}
      </Button>
    </form>
  )
}
