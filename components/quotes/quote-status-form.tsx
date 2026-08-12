"use client"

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

import type { QuoteAdminState } from "@/app/admin/quotes/actions"

export function QuoteStatusForm({
  action,
  currentStatus,
  internalNotes,
}: {
  action: (prev: QuoteAdminState, formData: FormData) => Promise<QuoteAdminState>
  currentStatus: string
  internalNotes: string | null
}) {
  const [state, formAction, pending] = useActionState<QuoteAdminState, FormData>(
    action,
    {}
  )

  return (
    <form action={formAction} className="grid gap-4">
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
      <div className="grid gap-2">
        <Label htmlFor="status">Status</Label>
        <Select name="status" defaultValue={currentStatus}>
          <SelectTrigger id="status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="requested">Requested</SelectItem>
            <SelectItem value="preparing">Preparing</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="viewed">Viewed</SelectItem>
            <SelectItem value="accepted">Accepted</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="converted">Converted</SelectItem>
          </SelectContent>
        </Select>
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
