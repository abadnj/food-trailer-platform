"use client"

import * as React from "react"
import { UserRoundCheck } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

import type { LeadFormState } from "@/app/admin/leads/actions"

export function ConvertLeadButton({
  action,
}: {
  action: () => Promise<LeadFormState>
}) {
  const [error, setError] = React.useState<string | null>(null)
  const [pending, startTransition] = React.useTransition()

  function convert() {
    startTransition(async () => {
      // On success the action redirects, so only failures return here.
      const result = await action()
      setError(result?.error ?? null)
    })
  }

  return (
    <div className="grid gap-3">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button disabled={pending}>
            <UserRoundCheck className="mr-1 size-4" aria-hidden />
            {pending ? "Converting…" : "Convert to customer"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Convert this lead?</AlertDialogTitle>
            <AlertDialogDescription>
              We&apos;ll link this lead to an existing customer if the email or
              phone already matches one, otherwise a new customer record is
              created. The lead is then marked converted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={convert}>Convert</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
