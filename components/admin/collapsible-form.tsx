"use client"

import * as React from "react"
import { useActionState } from "react"
import { Plus, X } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export interface FormActionState {
  error?: string
  success?: string
}

/**
 * "Add new" panel used across the pricing admin: collapsed by default,
 * resets and closes on a successful submit.
 */
export function CollapsibleForm({
  title,
  triggerLabel,
  action,
  children,
  submitLabel = "Save",
}: {
  title: string
  triggerLabel: string
  action: (prev: FormActionState, formData: FormData) => Promise<FormActionState>
  children: React.ReactNode
  submitLabel?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [state, formAction, pending] = useActionState<FormActionState, FormData>(
    action,
    {}
  )

  // Collapse and clear the form when a submission succeeds. Deriving this
  // during render (rather than in an effect) avoids a cascading re-render;
  // bumping `resetKey` remounts the form, which clears its inputs.
  const [seenState, setSeenState] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seenState) {
    setSeenState(state)
    if (state.success) {
      setOpen(false)
      setResetKey((key) => key + 1)
    }
  }

  if (!open) {
    return (
      <div className="grid gap-3">
        {state.success && (
          <Alert>
            <AlertDescription>{state.success}</AlertDescription>
          </Alert>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="justify-self-start"
        >
          <Plus className="mr-1 size-4" aria-hidden />
          {triggerLabel}
        </Button>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
          aria-label="Close form"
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
          {children}
          <Button type="submit" disabled={pending} className="justify-self-start">
            {pending ? "Saving…" : submitLabel}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
