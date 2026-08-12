"use client"

import * as React from "react"
import Link from "next/link"
import { TriangleAlert, UserRoundCheck } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import { StatusBadge } from "@/components/admin/status-badge"

import type { LeadFormState } from "@/app/admin/leads/actions"

type ConvertChoice = { mode: "link"; customerId: string } | { mode: "create" }

function describeMatch(matchedOn: ("email" | "phone")[]): string {
  if (matchedOn.length === 2) return "Same email and phone"
  if (matchedOn[0] === "email") return "Same email"
  if (matchedOn[0] === "phone") return "Same phone"
  return "Similar details"
}

/**
 * Lead conversion.
 *
 * The first attempt asks the server whether this lead looks like an existing
 * customer. If it does, the operator decides whether to link to that record or
 * create a new one — the action never picks silently, because a wrong guess
 * either splits a customer's history or merges two different businesses.
 */
export function ConvertLeadButton({
  action,
}: {
  action: (choice?: ConvertChoice) => Promise<LeadFormState>
}) {
  const [state, setState] = React.useState<LeadFormState>({})
  const [pending, startTransition] = React.useTransition()

  function run(choice?: ConvertChoice) {
    startTransition(async () => {
      // On success the action redirects, so only failures and match prompts
      // come back here.
      const result = await action(choice)
      setState(result ?? {})
    })
  }

  const matches = state.matches ?? []

  if (matches.length > 0) {
    return (
      <div className="grid gap-3">
        <Alert variant="destructive">
          <TriangleAlert className="size-4" aria-hidden />
          <AlertTitle>
            {matches.length === 1
              ? "This lead may already be a customer"
              : `Found ${matches.length} possible existing customers`}
          </AlertTitle>
          <AlertDescription>
            <div className="w-full space-y-3">
              <p>
                Link this lead to the right record, or create a new customer if
                none of these is the same person or business.
              </p>

              <ul className="w-full divide-y rounded-md border bg-background">
                {matches.map((match) => (
                  <li key={match.id} className="p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                          {match.name}
                          <StatusBadge status={match.status} />
                          <Badge variant="outline" className="font-normal">
                            {describeMatch(match.matchedOn)}
                          </Badge>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {[match.email, match.phone]
                            .filter(Boolean)
                            .join(" · ") || "No contact details"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin/customers/${match.id}`}>Open</Link>
                        </Button>
                        <Button
                          size="sm"
                          disabled={pending}
                          onClick={() =>
                            run({ mode: "link", customerId: match.id })
                          }
                        >
                          Link to this
                        </Button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => run({ mode: "create" })}
                >
                  {pending ? "Converting…" : "Create a new customer instead"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => setState({})}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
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
              We&apos;ll check whether this lead matches an existing customer
              first. If it does, you&apos;ll choose whether to link them or create
              a separate record. The lead is then marked converted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => run()}>Continue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
