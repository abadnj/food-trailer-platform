"use client"

import * as React from "react"
import { useActionState } from "react"
import Link from "next/link"

import { DuplicateWarning } from "@/components/customers/duplicate-warning"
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

import type { CustomerFormState } from "@/app/admin/customers/actions"

export interface CustomerFormValues {
  customer_type?: string | null
  first_name?: string | null
  last_name?: string | null
  company_name?: string | null
  email?: string | null
  phone?: string | null
  secondary_phone?: string | null
  preferred_contact_method?: string | null
  status?: string | null
  source?: string | null
  internal_notes?: string | null
}

export function CustomerForm({
  action,
  defaults,
  submitLabel,
  cancelHref,
}: {
  action: (
    prev: CustomerFormState,
    formData: FormData
  ) => Promise<CustomerFormState>
  defaults?: CustomerFormValues
  submitLabel: string
  cancelHref: string
}) {
  const [state, formAction, pending] = useActionState<CustomerFormState, FormData>(
    action,
    {}
  )
  const formRef = React.useRef<HTMLFormElement>(null)

  const duplicates = state.duplicates ?? []

  // Resubmits the same form with the duplicate acknowledged. The flag lives in
  // a hidden input the action reads, so the decision travels with the request
  // rather than being held in client state.
  function confirmDespiteDuplicate() {
    const form = formRef.current
    if (!form) return
    const flag = form.elements.namedItem(
      "confirm_duplicate"
    ) as HTMLInputElement | null
    if (flag) flag.value = "1"
    form.requestSubmit()
  }

  return (
    <form ref={formRef} action={formAction} className="grid max-w-3xl gap-6">
      <input type="hidden" name="confirm_duplicate" defaultValue="" />

      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      {duplicates.length > 0 && (
        <DuplicateWarning
          duplicates={duplicates}
          onConfirm={confirmDespiteDuplicate}
          pending={pending}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="customer_type">Customer type</Label>
              <Select
                name="customer_type"
                defaultValue={defaults?.customer_type ?? "individual"}
              >
                <SelectTrigger id="customer_type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="status">Status</Label>
              <Select name="status" defaultValue={defaults?.status ?? "lead"}>
                <SelectTrigger id="status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="lead">Lead</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="blocked">Blocked</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="first_name">First name</Label>
              <Input
                id="first_name"
                name="first_name"
                defaultValue={defaults?.first_name ?? ""}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="last_name">Last name</Label>
              <Input
                id="last_name"
                name="last_name"
                defaultValue={defaults?.last_name ?? ""}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company_name">Company</Label>
            <Input
              id="company_name"
              name="company_name"
              defaultValue={defaults?.company_name ?? ""}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contact</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={defaults?.email ?? ""}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                name="phone"
                type="tel"
                defaultValue={defaults?.phone ?? ""}
              />
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="secondary_phone">Secondary phone</Label>
              <Input
                id="secondary_phone"
                name="secondary_phone"
                type="tel"
                defaultValue={defaults?.secondary_phone ?? ""}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="preferred_contact_method">Preferred contact</Label>
              <Select
                name="preferred_contact_method"
                defaultValue={defaults?.preferred_contact_method ?? undefined}
              >
                <SelectTrigger id="preferred_contact_method" className="w-full">
                  <SelectValue placeholder="No preference" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="source">Source</Label>
            <Input
              id="source"
              name="source"
              placeholder="e.g. website, referral, walk-in"
              defaultValue={defaults?.source ?? ""}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Internal notes</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            id="internal_notes"
            name="internal_notes"
            rows={5}
            defaultValue={defaults?.internal_notes ?? ""}
            placeholder="Only visible to staff."
          />
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link href={cancelHref}>Cancel</Link>
        </Button>
      </div>
    </form>
  )
}
