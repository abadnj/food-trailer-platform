"use client"

import { useActionState } from "react"

import {
  updatePortalProfile,
  type PortalActionState,
} from "@/lib/portal/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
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

export function PortalProfileForm({
  customer,
}: {
  customer: {
    first_name: string | null
    last_name: string | null
    company_name: string | null
    email: string | null
    phone: string | null
    secondary_phone: string | null
    preferred_contact_method: string | null
  }
}) {
  const [state, formAction, pending] = useActionState<
    PortalActionState,
    FormData
  >(updatePortalProfile, {})

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="first_name">First name</Label>
          <Input
            id="first_name"
            name="first_name"
            defaultValue={customer.first_name ?? ""}
            autoComplete="given-name"
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="last_name">Last name</Label>
          <Input
            id="last_name"
            name="last_name"
            defaultValue={customer.last_name ?? ""}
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
          defaultValue={customer.company_name ?? ""}
          autoComplete="organization"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          value={customer.email ?? ""}
          readOnly
          disabled
        />
        <p className="text-xs text-muted-foreground">
          This is the address you sign in with. Contact us if you need it changed.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            name="phone"
            type="tel"
            defaultValue={customer.phone ?? ""}
            autoComplete="tel"
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="secondary_phone">
            Second phone{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="secondary_phone"
            name="secondary_phone"
            type="tel"
            defaultValue={customer.secondary_phone ?? ""}
          />
        </div>
      </div>

      <div className="grid gap-1.5 sm:max-w-xs">
        <Label htmlFor="preferred_contact_method">
          Preferred contact method
        </Label>
        <Select
          name="preferred_contact_method"
          defaultValue={customer.preferred_contact_method ?? undefined}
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
      {state.success && (
        <Alert>
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  )
}
