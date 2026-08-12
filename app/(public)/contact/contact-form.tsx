"use client"

import { useActionState } from "react"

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
import { Textarea } from "@/components/ui/textarea"
import { UtmFields } from "@/components/forms/utm-fields"

import { submitContactForm, type ContactActionState } from "./actions"

export function ContactForm() {
  const [state, formAction, pending] = useActionState<
    ContactActionState,
    FormData
  >(submitContactForm, {})

  if (state.success) {
    return (
      <Alert>
        <AlertTitle>Message sent</AlertTitle>
        <AlertDescription>
          Thanks for reaching out — we&apos;ll get back to you within one business
          day.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <form action={formAction} className="relative grid gap-5">
      <UtmFields />
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="name">Name *</Label>
          <Input id="name" name="name" autoComplete="name" required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="company">Company</Label>
          <Input id="company" name="company" autoComplete="organization" />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="email">Email *</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="inquiry_type">What can we help with?</Label>
        <Select name="inquiry_type" defaultValue="general">
          <SelectTrigger id="inquiry_type" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="rental">Renting a trailer</SelectItem>
            <SelectItem value="trailer_sale">Buying a trailer</SelectItem>
            <SelectItem value="custom_build">Custom build</SelectItem>
            <SelectItem value="general">Something else</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="message">Message *</Label>
        <Textarea id="message" name="message" rows={6} required />
      </div>
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? "Sending…" : "Send message"}
      </Button>
    </form>
  )
}
