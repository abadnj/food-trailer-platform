"use client"

import { useActionState } from "react"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { UtmFields } from "@/components/forms/utm-fields"

import { submitQuote, type QuoteActionState } from "@/app/(public)/quote/actions"

export function CustomBuildForm() {
  const [state, formAction, pending] = useActionState<QuoteActionState, FormData>(
    submitQuote,
    {}
  )

  if (state.quoteNumber) {
    return (
      <div className="rounded-lg border bg-background p-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-orange-600" aria-hidden />
        <h3 className="mt-4 text-xl font-bold">Inquiry received</h3>
        <p className="mt-2 text-muted-foreground">
          Your reference number is{" "}
          <span className="font-semibold text-foreground">
            {state.quoteNumber}
          </span>
          . We&apos;ll reach out within one business day to schedule your design
          consultation.
        </p>
        <Button className="mt-6" asChild>
          <Link href="/rentals">Browse the rental fleet</Link>
        </Button>
      </div>
    )
  }

  return (
    <form action={formAction} className="relative grid gap-5">
      <UtmFields />
      <input type="hidden" name="quote_type" value="custom_build" />

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="cb-size">Desired trailer size *</Label>
          <Input id="cb-size" name="desired_size" placeholder="e.g. 20 ft" required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cb-business">Intended business type *</Label>
          <Input
            id="cb-business"
            name="business_type"
            placeholder="e.g. BBQ, coffee, tacos"
            required
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="cb-equipment">Required equipment</Label>
        <Textarea
          id="cb-equipment"
          name="required_equipment"
          rows={3}
          placeholder="Fryers, flat top, refrigeration, hood system…"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="cb-electrical">Electrical requirements</Label>
          <Input
            id="cb-electrical"
            name="electrical_requirements"
            placeholder="e.g. 50A service, onboard generator"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cb-plumbing">Plumbing requirements</Label>
          <Input
            id="cb-plumbing"
            name="plumbing_requirements"
            placeholder="e.g. 3-comp sink, water heater"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="cb-budget">Estimated budget</Label>
          <Input
            id="cb-budget"
            name="estimated_budget"
            placeholder="e.g. $70,000–$90,000"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cb-completion">Target completion date</Label>
          <Input
            id="cb-completion"
            name="target_completion"
            placeholder="e.g. Spring 2027"
          />
        </div>
      </div>

      <fieldset className="grid gap-5 rounded-lg border bg-background p-5">
        <legend className="px-2 text-sm font-semibold">Your contact info</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="cb-first">First name *</Label>
            <Input id="cb-first" name="first_name" autoComplete="given-name" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cb-last">Last name *</Label>
            <Input id="cb-last" name="last_name" autoComplete="family-name" required />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cb-company">Company</Label>
          <Input id="cb-company" name="company_name" autoComplete="organization" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="cb-email">Email *</Label>
            <Input id="cb-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cb-phone">Phone *</Label>
            <Input id="cb-phone" name="phone" type="tel" autoComplete="tel" required />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="cb-notes">Anything else?</Label>
          <Textarea id="cb-notes" name="notes" rows={4} />
        </div>
      </fieldset>

      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Submitting…" : "Request build consultation"}
      </Button>
    </form>
  )
}
