"use client"

import * as React from "react"
import { useActionState } from "react"
import Link from "next/link"

import { customerDisplayName } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

import { createQuote, type QuoteAdminState } from "../actions"

interface Party {
  id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
}

const NONE = "__none"

export function QuoteCreateForm({
  customers,
  leads,
  trailers,
}: {
  customers: Party[]
  leads: Party[]
  trailers: { id: string; name: string; rental_enabled: boolean; sale_enabled: boolean }[]
}) {
  const [state, formAction, pending] = useActionState<QuoteAdminState, FormData>(
    createQuote,
    {}
  )
  const [quoteType, setQuoteType] = React.useState("rental")

  const needsTrailer = quoteType === "rental" || quoteType === "sale"
  const trailerOptions = trailers.filter((t) =>
    quoteType === "sale" ? t.sale_enabled : t.rental_enabled
  )

  return (
    <form action={formAction} className="grid max-w-3xl gap-6">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quote</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor="quote_type">Quote type</Label>
            <Select
              name="quote_type"
              value={quoteType}
              onValueChange={setQuoteType}
            >
              <SelectTrigger id="quote_type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="rental">Rental</SelectItem>
                <SelectItem value="sale">Sale</SelectItem>
                <SelectItem value="custom_build">Custom build</SelectItem>
                <SelectItem value="general">General</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="customer_id">Customer</Label>
              <Select name="customer_id">
                <SelectTrigger id="customer_id" className="w-full">
                  <SelectValue placeholder="Select a customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((customer) => (
                    <SelectItem key={customer.id} value={customer.id}>
                      {customerDisplayName(customer)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="lead_id">Or lead</Label>
              <Select name="lead_id">
                <SelectTrigger id="lead_id" className="w-full">
                  <SelectValue placeholder="Select a lead" />
                </SelectTrigger>
                <SelectContent>
                  {leads.map((lead) => (
                    <SelectItem key={lead.id} value={lead.id}>
                      {customerDisplayName(lead)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Pick at least one — a customer for existing accounts, or a lead for
            new inquiries.
          </p>
        </CardContent>
      </Card>

      {needsTrailer && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {quoteType === "sale" ? "Trailer" : "Rental details"}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-2">
              <Label htmlFor="trailer_id">Trailer</Label>
              <Select name="trailer_id" key={quoteType}>
                <SelectTrigger id="trailer_id" className="w-full">
                  <SelectValue placeholder="Select a trailer" />
                </SelectTrigger>
                <SelectContent>
                  {trailerOptions.length > 0 ? (
                    trailerOptions.map((trailer) => (
                      <SelectItem key={trailer.id} value={trailer.id}>
                        {trailer.name}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value={NONE} disabled>
                      No eligible trailers
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            {quoteType === "rental" && (
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="requested_start_date">Start date</Label>
                  <Input
                    id="requested_start_date"
                    name="requested_start_date"
                    type="date"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="requested_end_date">End date</Label>
                  <Input
                    id="requested_end_date"
                    name="requested_end_date"
                    type="date"
                  />
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Totals are calculated server-side from the trailer&apos;s rates and
              any active pricing rules.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="customer_message">Customer message</Label>
            <Textarea id="customer_message" name="customer_message" rows={3} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="internal_notes">Internal notes</Label>
            <Textarea id="internal_notes" name="internal_notes" rows={3} />
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create quote"}
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href="/admin/quotes">Cancel</Link>
        </Button>
      </div>
    </form>
  )
}
