"use client"

import * as React from "react"
import { useActionState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

import {
  claimReservationForCurrentUser,
  updateReservationCustomer,
  type ReservationActionState,
} from "@/lib/reservations/actions"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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

/**
 * Sign-in gate and contact details.
 *
 * An anonymous visitor may hold a trailer, but nothing about their identity is
 * stored until they authenticate — so this is where the flow stops for
 * unauthenticated visitors. The reservation itself survives the round trip
 * because it lives in the database and is identified by an httpOnly cookie, not
 * by anything the sign-in page has to carry.
 */
export function CustomerStep({
  authenticated,
  linked,
  customer,
  returnTo,
  nextHref,
}: {
  authenticated: boolean
  /** Whether the reservation is already attached to a customer record. */
  linked: boolean
  customer: {
    first_name: string | null
    last_name: string | null
    company_name: string | null
    email: string | null
    phone: string | null
    preferred_contact_method: string | null
  } | null
  returnTo: string
  nextHref: string
}) {
  const router = useRouter()

  const [claimState, claimAction, claiming] = useActionState<
    ReservationActionState,
    FormData
  >(async () => claimReservationForCurrentUser(), {})

  const [state, formAction, pending] = useActionState<
    ReservationActionState,
    FormData
  >(updateReservationCustomer, {})

  React.useEffect(() => {
    if (state.success) router.push(nextHref)
  }, [state.success, router, nextHref])

  if (!authenticated) {
    return (
      <section>
        <h2 className="text-lg font-semibold">Sign in to continue</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your dates are held. We need an account before we can take your
          details and documents.
        </p>

        <Alert className="mt-6">
          <AlertTitle>Your hold is saved</AlertTitle>
          <AlertDescription>
            <div className="w-full space-y-3">
              <p>
                Signing in or creating an account won&apos;t lose your progress —
                we&apos;ll bring you straight back here.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild>
                  <Link href={`/auth/login?redirect=${encodeURIComponent(returnTo)}`}>
                    Sign in
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/auth/signup">Create an account</Link>
                </Button>
              </div>
            </div>
          </AlertDescription>
        </Alert>
      </section>
    )
  }

  if (!linked) {
    return (
      <section>
        <h2 className="text-lg font-semibold">Link this reservation</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          We&apos;ll attach these dates to your account. If you&apos;ve enquired
          with us before, we&apos;ll match you to your existing record rather
          than creating a duplicate.
        </p>

        {claimState.error && (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription>{claimState.error}</AlertDescription>
          </Alert>
        )}

        <form action={claimAction} className="mt-6">
          <Button type="submit" disabled={claiming}>
            {claiming ? "Linking…" : "Continue"}
          </Button>
        </form>
      </section>
    )
  }

  return (
    <section>
      <h2 className="text-lg font-semibold">Your details</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        We use these to prepare your rental agreement and to reach you about
        collection or delivery.
      </p>

      <form action={formAction} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="first_name">First name</Label>
            <Input
              id="first_name"
              name="first_name"
              defaultValue={customer?.first_name ?? ""}
              autoComplete="given-name"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="last_name">Last name</Label>
            <Input
              id="last_name"
              name="last_name"
              defaultValue={customer?.last_name ?? ""}
              autoComplete="family-name"
              required
            />
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="company_name">
            Business name{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="company_name"
            name="company_name"
            defaultValue={customer?.company_name ?? ""}
            autoComplete="organization"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={customer?.email ?? ""}
              autoComplete="email"
              required
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={customer?.phone ?? ""}
              autoComplete="tel"
              required
            />
          </div>
        </div>

        <div className="grid gap-1.5 sm:max-w-xs">
          <Label htmlFor="preferred_contact_method">
            How should we reach you?
          </Label>
          <Select
            name="preferred_contact_method"
            defaultValue={customer?.preferred_contact_method ?? undefined}
          >
            <SelectTrigger id="preferred_contact_method">
              <SelectValue placeholder="No preference" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="phone">Phone call</SelectItem>
              <SelectItem value="sms">Text message</SelectItem>
              <SelectItem value="email">Email</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {state.error && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Continue"}
        </Button>
      </form>
    </section>
  )
}
