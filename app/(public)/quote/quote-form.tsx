"use client"

import * as React from "react"
import { useActionState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CheckCircle2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { UtmFields } from "@/components/forms/utm-fields"

import { submitQuote, type QuoteActionState } from "./actions"

export interface TrailerOption {
  id: string
  name: string
  rental_enabled: boolean
  sale_enabled: boolean
}

type QuoteType = "rental" | "sale" | "custom_build" | "general"

const TAB_LABELS: Record<QuoteType, string> = {
  rental: "Rent",
  sale: "Buy",
  custom_build: "Custom build",
  general: "Something else",
}

export function QuoteForm({ trailers }: { trailers: TrailerOption[] }) {
  const searchParams = useSearchParams()
  const router = useRouter()

  const initialType = (() => {
    const raw = searchParams.get("type")
    if (raw === "rental" || raw === "sale" || raw === "custom_build" || raw === "general") {
      return raw
    }
    return "rental"
  })()

  const [quoteType, setQuoteType] = React.useState<QuoteType>(initialType)
  const [state, formAction, pending] = useActionState<QuoteActionState, FormData>(
    submitQuote,
    {}
  )

  const preselectedTrailer = searchParams.get("trailer") ?? undefined
  const today = new Date().toISOString().slice(0, 10)

  // Carried over from the availability checker and the sales financing CTA so
  // the visitor doesn't retype what they already told us.
  const prefilledStart = searchParams.get("start") ?? ""
  const prefilledEnd = searchParams.get("end") ?? ""
  const prefilledFinancing = searchParams.get("financing") === "1"

  const rentalTrailers = trailers.filter((t) => t.rental_enabled)
  const saleTrailers = trailers.filter((t) => t.sale_enabled)

  if (state.quoteNumber) {
    return (
      <div className="rounded-lg border bg-muted/40 p-8 text-center">
        <CheckCircle2 className="mx-auto size-12 text-orange-600" aria-hidden />
        <h2 className="mt-4 text-2xl font-bold">Quote request received</h2>
        <p className="mt-2 text-muted-foreground">
          Your reference number is{" "}
          <span className="font-semibold text-foreground">
            {state.quoteNumber}
          </span>
          . We&apos;ll review the details and get back to you within one business
          day.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/rentals">Browse more trailers</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push("/")}
          >
            Back to home
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <Tabs
        value={quoteType}
        onValueChange={(value) => setQuoteType(value as QuoteType)}
      >
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4">
          {(Object.keys(TAB_LABELS) as QuoteType[]).map((type) => (
            <TabsTrigger key={type} value={type}>
              {TAB_LABELS[type]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <form action={formAction} className="relative grid gap-6">
        <UtmFields />
        <input type="hidden" name="quote_type" value={quoteType} />

        {state.error && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}

        {quoteType === "rental" && (
          <fieldset className="grid gap-5 rounded-lg border p-5">
            <legend className="px-2 text-sm font-semibold">Rental details</legend>
            <div className="grid gap-2">
              <Label htmlFor="rental-trailer">Trailer *</Label>
              <Select name="trailer_id" defaultValue={preselectedTrailer} required>
                <SelectTrigger id="rental-trailer" className="w-full">
                  <SelectValue placeholder="Choose a trailer" />
                </SelectTrigger>
                <SelectContent>
                  {rentalTrailers.map((trailer) => (
                    <SelectItem key={trailer.id} value={trailer.id}>
                      {trailer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="requested_start_date">Start date *</Label>
                <Input
                  id="requested_start_date"
                  name="requested_start_date"
                  type="date"
                  min={today}
                  defaultValue={prefilledStart}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="requested_end_date">End date *</Label>
                <Input
                  id="requested_end_date"
                  name="requested_end_date"
                  type="date"
                  min={prefilledStart || today}
                  defaultValue={prefilledEnd}
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="delivery_preference">Pickup or delivery?</Label>
              <Select name="delivery_preference" defaultValue="pickup">
                <SelectTrigger id="delivery_preference" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pickup">I&apos;ll pick it up</SelectItem>
                  <SelectItem value="delivery">Please deliver it</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </fieldset>
        )}

        {quoteType === "sale" && (
          <fieldset className="grid gap-5 rounded-lg border p-5">
            <legend className="px-2 text-sm font-semibold">Purchase details</legend>
            <div className="grid gap-2">
              <Label htmlFor="sale-trailer">Trailer *</Label>
              <Select name="trailer_id" defaultValue={preselectedTrailer} required>
                <SelectTrigger id="sale-trailer" className="w-full">
                  <SelectValue placeholder="Choose a trailer" />
                </SelectTrigger>
                <SelectContent>
                  {saleTrailers.map((trailer) => (
                    <SelectItem key={trailer.id} value={trailer.id}>
                      {trailer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <Checkbox
                id="financing_interest"
                name="financing_interest"
                defaultChecked={prefilledFinancing}
              />
              <Label htmlFor="financing_interest" className="font-normal">
                I&apos;m interested in financing options
              </Label>
            </div>
          </fieldset>
        )}

        {quoteType === "custom_build" && (
          <fieldset className="grid gap-5 rounded-lg border p-5">
            <legend className="px-2 text-sm font-semibold">Your build</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="desired_size">Desired trailer size *</Label>
                <Input
                  id="desired_size"
                  name="desired_size"
                  placeholder="e.g. 20 ft"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="business_type">Intended business type *</Label>
                <Input
                  id="business_type"
                  name="business_type"
                  placeholder="e.g. BBQ, coffee, tacos"
                  required
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="required_equipment">Required equipment</Label>
              <Textarea
                id="required_equipment"
                name="required_equipment"
                rows={3}
                placeholder="Fryers, flat top, refrigeration, hood system…"
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="electrical_requirements">Electrical requirements</Label>
                <Input
                  id="electrical_requirements"
                  name="electrical_requirements"
                  placeholder="e.g. 50A service, generator"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="plumbing_requirements">Plumbing requirements</Label>
                <Input
                  id="plumbing_requirements"
                  name="plumbing_requirements"
                  placeholder="e.g. 3-comp sink, water heater"
                />
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="estimated_budget">Estimated budget</Label>
                <Input
                  id="estimated_budget"
                  name="estimated_budget"
                  placeholder="e.g. $70,000–$90,000"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="target_completion">Target completion</Label>
                <Input
                  id="target_completion"
                  name="target_completion"
                  placeholder="e.g. Spring 2027"
                />
              </div>
            </div>
          </fieldset>
        )}

        {quoteType === "general" && (
          <fieldset className="grid gap-5 rounded-lg border p-5">
            <legend className="px-2 text-sm font-semibold">Your question</legend>
            <div className="grid gap-2">
              <Label htmlFor="message">What do you need? *</Label>
              <Textarea id="message" name="message" rows={5} required />
            </div>
          </fieldset>
        )}

        <fieldset className="grid gap-5 rounded-lg border p-5">
          <legend className="px-2 text-sm font-semibold">Your contact info</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="first_name">First name *</Label>
              <Input id="first_name" name="first_name" autoComplete="given-name" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="last_name">Last name *</Label>
              <Input id="last_name" name="last_name" autoComplete="family-name" required />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company_name">Company</Label>
            <Input id="company_name" name="company_name" autoComplete="organization" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="email">Email *</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone *</Label>
              <Input id="phone" name="phone" type="tel" autoComplete="tel" required />
            </div>
          </div>
          {quoteType !== "general" && (
            <div className="grid gap-2">
              <Label htmlFor="notes">Anything else we should know?</Label>
              <Textarea id="notes" name="notes" rows={4} />
            </div>
          )}
        </fieldset>

        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="justify-self-start"
        >
          {pending ? "Submitting…" : "Request quote"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Pricing shown online is an estimate. Your written quote confirms final
          pricing and availability.
        </p>
      </form>
    </div>
  )
}
