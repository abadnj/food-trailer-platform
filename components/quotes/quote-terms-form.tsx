"use client"

import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import type { QuoteItemState } from "@/app/admin/quotes/item-actions"

/**
 * Deposit and expiry. The deposit feeds the payable total, so saving here
 * triggers a server-side recalculation.
 */
export function QuoteTermsForm({
  action,
  depositAmount,
  expiresAt,
}: {
  action: (prev: QuoteItemState, formData: FormData) => Promise<QuoteItemState>
  depositAmount: number
  expiresAt: string | null
}) {
  const [state, formAction, pending] = useActionState<QuoteItemState, FormData>(
    action,
    {}
  )

  const today = new Date().toISOString().slice(0, 10)
  const expiryValue = expiresAt ? expiresAt.slice(0, 10) : ""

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

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="deposit_amount">Security deposit</Label>
          <Input
            id="deposit_amount"
            name="deposit_amount"
            type="number"
            step="0.01"
            min="0"
            defaultValue={depositAmount}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="expires_at">Quote expires</Label>
          <Input
            id="expires_at"
            name="expires_at"
            type="date"
            min={today}
            defaultValue={expiryValue}
          />
        </div>
      </div>

      <Button type="submit" size="sm" disabled={pending} className="justify-self-start">
        {pending ? "Saving…" : "Save terms"}
      </Button>
    </form>
  )
}
