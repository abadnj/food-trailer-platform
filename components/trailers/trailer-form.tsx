"use client"

import * as React from "react"
import { useActionState } from "react"
import Link from "next/link"

import { slugify } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

import type { TrailerFormState } from "@/app/admin/trailers/actions"

export interface TrailerFormDefaults {
  [key: string]: unknown
}

const TRAILER_STATUSES = [
  "available",
  "hold",
  "reserved",
  "rented",
  "maintenance",
  "inspection",
  "cleaning",
  "transport",
  "for_sale",
  "sold",
  "inactive",
  "retired",
] as const

function NumberField({
  id,
  label,
  defaultValue,
  step = "any",
  suffix,
}: {
  id: string
  label: string
  defaultValue?: unknown
  step?: string
  suffix?: string
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>
        {label}
        {suffix && (
          <span className="font-normal text-muted-foreground"> ({suffix})</span>
        )}
      </Label>
      <Input
        id={id}
        name={id}
        type="number"
        step={step}
        min={0}
        defaultValue={defaultValue != null ? String(defaultValue) : ""}
      />
    </div>
  )
}

function TextField({
  id,
  label,
  defaultValue,
  placeholder,
}: {
  id: string
  label: string
  defaultValue?: unknown
  placeholder?: string
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={id}
        placeholder={placeholder}
        defaultValue={defaultValue != null ? String(defaultValue) : ""}
      />
    </div>
  )
}

export function TrailerForm({
  action,
  defaults,
  locations,
  categories,
  submitLabel,
  cancelHref,
}: {
  action: (prev: TrailerFormState, formData: FormData) => Promise<TrailerFormState>
  defaults?: TrailerFormDefaults
  locations: { id: string; name: string }[]
  categories: { id: string; name: string }[]
  submitLabel: string
  cancelHref: string
}) {
  const [state, formAction, pending] = useActionState<TrailerFormState, FormData>(
    action,
    {}
  )
  const [slug, setSlug] = React.useState(String(defaults?.slug ?? ""))
  const slugTouched = React.useRef(Boolean(defaults?.slug))

  const value = (key: string) =>
    defaults?.[key] != null ? String(defaults[key]) : ""
  const bool = (key: string) => Boolean(defaults?.[key])

  return (
    <form action={formAction} className="grid max-w-4xl gap-6">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField id="unit_number" label="Unit number *" defaultValue={defaults?.unit_number} />
            <div className="grid gap-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                name="name"
                defaultValue={value("name")}
                required
                onChange={(event) => {
                  if (!slugTouched.current) setSlug(slugify(event.target.value))
                }}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="slug">URL slug *</Label>
            <Input
              id="slug"
              name="slug"
              value={slug}
              onChange={(event) => {
                slugTouched.current = true
                setSlug(event.target.value)
              }}
              required
            />
            <p className="text-xs text-muted-foreground">
              Public URL: /rentals/{slug || "your-slug"}
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="location_id">Location *</Label>
              <Select name="location_id" defaultValue={value("location_id") || locations[0]?.id}>
                <SelectTrigger id="location_id" className="w-full">
                  <SelectValue placeholder="Select a location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="trailer_category_id">Category</Label>
              <Select
                name="trailer_category_id"
                defaultValue={value("trailer_category_id") || undefined}
              >
                <SelectTrigger id="trailer_category_id" className="w-full">
                  <SelectValue placeholder="No category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="short_description">Short description</Label>
            <Input
              id="short_description"
              name="short_description"
              maxLength={300}
              defaultValue={value("short_description")}
              placeholder="One line shown on cards and search results."
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="description">Full description</Label>
            <Textarea
              id="description"
              name="description"
              rows={6}
              defaultValue={value("description")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Availability & visibility</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2 sm:max-w-xs">
            <Label htmlFor="status">Status</Label>
            <Select name="status" defaultValue={value("status") || "available"}>
              <SelectTrigger id="status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRAILER_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status
                      .split("_")
                      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                      .join(" ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { id: "rental_enabled", label: "Available for rent" },
              { id: "sale_enabled", label: "Available for sale" },
              { id: "featured", label: "Featured on the website" },
              { id: "website_visible", label: "Visible on the public website" },
            ].map((field) => (
              <div key={field.id} className="flex items-center gap-3">
                <Checkbox id={field.id} name={field.id} defaultChecked={bool(field.id)} />
                <Label htmlFor={field.id} className="font-normal">
                  {field.label}
                </Label>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pricing</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          <NumberField id="daily_rate" label="Daily rate" defaultValue={defaults?.daily_rate} step="0.01" />
          <NumberField id="weekly_rate" label="Weekly rate" defaultValue={defaults?.weekly_rate} step="0.01" />
          <NumberField id="monthly_rate" label="Monthly rate" defaultValue={defaults?.monthly_rate} step="0.01" />
          <NumberField id="security_deposit" label="Security deposit" defaultValue={defaults?.security_deposit} step="0.01" />
          <NumberField id="cleaning_fee" label="Cleaning fee" defaultValue={defaults?.cleaning_fee} step="0.01" />
          <NumberField id="mileage_rate" label="Mileage rate" defaultValue={defaults?.mileage_rate} step="0.01" suffix="per mile" />
          <NumberField id="minimum_rental_days" label="Minimum rental days" defaultValue={defaults?.minimum_rental_days ?? 1} step="1" />
          <NumberField id="sale_price" label="Sale price" defaultValue={defaults?.sale_price} step="0.01" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Specifications</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          <TextField id="manufacturer" label="Manufacturer" defaultValue={defaults?.manufacturer} />
          <TextField id="model" label="Model" defaultValue={defaults?.model} />
          <NumberField id="model_year" label="Model year" defaultValue={defaults?.model_year} step="1" />
          <TextField id="vin" label="VIN" defaultValue={defaults?.vin} />
          <TextField id="serial_number" label="Serial number" defaultValue={defaults?.serial_number} />
          <TextField id="hitch_type" label="Hitch type" defaultValue={defaults?.hitch_type} />
          <NumberField id="length" label="Length" defaultValue={defaults?.length} suffix="ft" />
          <NumberField id="width" label="Width" defaultValue={defaults?.width} suffix="ft" />
          <NumberField id="height" label="Height" defaultValue={defaults?.height} suffix="ft" />
          <NumberField id="empty_weight" label="Empty weight" defaultValue={defaults?.empty_weight} suffix="lbs" />
          <NumberField id="gvwr" label="GVWR" defaultValue={defaults?.gvwr} suffix="lbs" />
          <NumberField id="axle_count" label="Axle count" defaultValue={defaults?.axle_count} step="1" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Utilities</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-3">
            <TextField
              id="electrical_service"
              label="Electrical service"
              defaultValue={defaults?.electrical_service}
              placeholder="e.g. 50A / 240V"
            />
            <NumberField id="water_capacity" label="Fresh water" defaultValue={defaults?.water_capacity} suffix="gal" />
            <NumberField
              id="wastewater_capacity"
              label="Wastewater"
              defaultValue={defaults?.wastewater_capacity}
              suffix="gal"
            />
            <TextField
              id="propane_configuration"
              label="Propane"
              defaultValue={defaults?.propane_configuration}
              placeholder="e.g. Dual 40lb tanks"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="electrical_requirements">Electrical requirements</Label>
            <Textarea
              id="electrical_requirements"
              name="electrical_requirements"
              rows={3}
              defaultValue={value("electrical_requirements")}
            />
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              id="generator_required"
              name="generator_required"
              defaultChecked={bool("generator_required")}
            />
            <Label htmlFor="generator_required" className="font-normal">
              Generator required
            </Label>
          </div>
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
