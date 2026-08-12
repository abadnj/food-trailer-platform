import type { Metadata } from "next"
import Link from "next/link"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { formatCurrency, formatDate, formatEnumLabel } from "@/lib/utils/format"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CollapsibleForm } from "@/components/admin/collapsible-form"
import { PricingPreview } from "@/components/admin/pricing-preview"
import { ToggleActive } from "@/components/admin/toggle-button"
import { EmptyState } from "@/components/shared/empty-state"

import {
  createDeliveryZone,
  createFeeType,
  createMileageRate,
  createPricingRule,
  toggleDeliveryZone,
  toggleFeeType,
  toggleMileageRate,
  togglePricingRule,
} from "./actions"

export const metadata: Metadata = { title: "Pricing" }

export default async function PricingPage() {
  await requirePermission("pricing.view")
  const { permissions } = await getCurrentUser()
  const canEdit = permissions.has("pricing.edit")

  const supabase = await createClient()
  const [
    { data: rules },
    { data: fees },
    { data: mileage },
    { data: zones },
    { data: trailers },
    { data: categories },
    { data: locations },
  ] = await Promise.all([
    supabase
      .from("pricing_rules")
      .select("*, trailers(name), trailer_categories(name)")
      .order("priority"),
    supabase.from("fee_types").select("*").order("name"),
    supabase
      .from("mileage_rates")
      .select("*, locations(name)")
      .order("effective_from", { ascending: false }),
    supabase
      .from("delivery_zones")
      .select("*, locations(name)")
      .order("radius_from"),
    supabase
      .from("trailers")
      .select("id, name, unit_number, daily_rate, weekly_rate, monthly_rate, security_deposit, cleaning_fee, minimum_rental_days, rental_enabled")
      .is("deleted_at", null)
      .eq("rental_enabled", true)
      .order("unit_number"),
    supabase.from("trailer_categories").select("id, name").order("sort_order"),
    supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
  ])

  return (
    <>
      <AdminPageHeader
        title="Pricing"
        description="Base rates, adjustment rules, fees, mileage and delivery zones."
      />

      <Tabs defaultValue="base">
        <TabsList className="mb-4 flex w-full flex-wrap justify-start">
          <TabsTrigger value="base">Base rates</TabsTrigger>
          <TabsTrigger value="rules">Pricing rules</TabsTrigger>
          <TabsTrigger value="fees">Fee types</TabsTrigger>
          <TabsTrigger value="mileage">Mileage</TabsTrigger>
          <TabsTrigger value="delivery">Delivery zones</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="base">
          {trailers && trailers.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border bg-background">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left">
                  <tr>
                    <th className="p-3 font-medium">Trailer</th>
                    <th className="p-3 font-medium">Daily</th>
                    <th className="p-3 font-medium">Weekly</th>
                    <th className="p-3 font-medium">Monthly</th>
                    <th className="p-3 font-medium">Deposit</th>
                    <th className="p-3 font-medium">Cleaning</th>
                    <th className="p-3 font-medium">Min days</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {trailers.map((trailer) => (
                    <tr key={trailer.id}>
                      <td className="p-3">
                        <Link
                          href={`/admin/trailers/${trailer.id}`}
                          className="font-medium hover:underline"
                        >
                          {trailer.name}
                        </Link>
                      </td>
                      <td className="p-3">{formatCurrency(trailer.daily_rate)}</td>
                      <td className="p-3">{formatCurrency(trailer.weekly_rate)}</td>
                      <td className="p-3">{formatCurrency(trailer.monthly_rate)}</td>
                      <td className="p-3">{formatCurrency(trailer.security_deposit)}</td>
                      <td className="p-3">{formatCurrency(trailer.cleaning_fee)}</td>
                      <td className="p-3">{trailer.minimum_rental_days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No rental-enabled trailers."
              description="Enable rentals on a trailer to manage its base rates."
            />
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Base rates are edited on each trailer&apos;s edit page.
          </p>
        </TabsContent>

        <TabsContent value="rules">
          <div className="grid gap-4">
            {canEdit && (
              <CollapsibleForm
                title="New pricing rule"
                triggerLabel="Add pricing rule"
                action={createPricingRule}
                submitLabel="Create rule"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="rule-name">Name *</Label>
                    <Input id="rule-name" name="name" required />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-type">Rule type</Label>
                    <Select name="rule_type" defaultValue="seasonal">
                      <SelectTrigger id="rule-type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="seasonal">Seasonal</SelectItem>
                        <SelectItem value="weekend">Weekend</SelectItem>
                        <SelectItem value="holiday">Holiday</SelectItem>
                        <SelectItem value="promotion">Promotion</SelectItem>
                        <SelectItem value="long_term_discount">Long-term discount</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="grid gap-2">
                    <Label htmlFor="rule-category">Category (optional)</Label>
                    <Select name="trailer_category_id">
                      <SelectTrigger id="rule-category" className="w-full">
                        <SelectValue placeholder="All categories" />
                      </SelectTrigger>
                      <SelectContent>
                        {(categories ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-trailer">Trailer (optional)</Label>
                    <Select name="trailer_id">
                      <SelectTrigger id="rule-trailer" className="w-full">
                        <SelectValue placeholder="All trailers" />
                      </SelectTrigger>
                      <SelectContent>
                        {(trailers ?? []).map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-location">Location (optional)</Label>
                    <Select name="location_id">
                      <SelectTrigger id="rule-location" className="w-full">
                        <SelectValue placeholder="All locations" />
                      </SelectTrigger>
                      <SelectContent>
                        {(locations ?? []).map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="grid gap-2">
                    <Label htmlFor="rule-start">Start date</Label>
                    <Input id="rule-start" name="start_date" type="date" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-end">End date</Label>
                    <Input id="rule-end" name="end_date" type="date" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-min-days">Min days</Label>
                    <Input id="rule-min-days" name="minimum_days" type="number" min={1} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-max-days">Max days</Label>
                    <Input id="rule-max-days" name="maximum_days" type="number" min={1} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="grid gap-2">
                    <Label htmlFor="rule-adj-type">Adjustment type</Label>
                    <Select name="adjustment_type" defaultValue="percentage">
                      <SelectTrigger id="rule-adj-type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">Percentage</SelectItem>
                        <SelectItem value="fixed_amount">Fixed amount</SelectItem>
                        <SelectItem value="rate_override">Rate override (per day)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-adj-value">
                      Value{" "}
                      <span className="font-normal text-muted-foreground">
                        (negative = discount)
                      </span>
                    </Label>
                    <Input
                      id="rule-adj-value"
                      name="adjustment_value"
                      type="number"
                      step="0.01"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="rule-priority">Priority</Label>
                    <Input
                      id="rule-priority"
                      name="priority"
                      type="number"
                      defaultValue={100}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Checkbox id="rule-stackable" name="stackable" />
                  <Label htmlFor="rule-stackable" className="font-normal">
                    Stackable with other rules
                  </Label>
                </div>
              </CollapsibleForm>
            )}

            {rules && rules.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left">
                    <tr>
                      <th className="p-3 font-medium">Name</th>
                      <th className="p-3 font-medium">Type</th>
                      <th className="p-3 font-medium">Applies to</th>
                      <th className="p-3 font-medium">Adjustment</th>
                      <th className="p-3 font-medium">Priority</th>
                      <th className="p-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rules.map((rule) => (
                      <tr key={rule.id}>
                        <td className="p-3 font-medium">{rule.name}</td>
                        <td className="p-3">{formatEnumLabel(rule.rule_type)}</td>
                        <td className="p-3 text-muted-foreground">
                          {rule.trailers?.name ??
                            rule.trailer_categories?.name ??
                            "All trailers"}
                        </td>
                        <td className="p-3">
                          {rule.adjustment_type === "percentage"
                            ? `${Number(rule.adjustment_value) > 0 ? "+" : ""}${Number(rule.adjustment_value)}%`
                            : formatCurrency(Number(rule.adjustment_value))}
                        </td>
                        <td className="p-3">{rule.priority}</td>
                        <td className="p-3">
                          {canEdit ? (
                            <ToggleActive
                              id={rule.id}
                              isActive={rule.is_active}
                              action={togglePricingRule}
                              label={`Toggle ${rule.name}`}
                            />
                          ) : rule.is_active ? (
                            "Yes"
                          ) : (
                            "No"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No pricing rules yet."
                description="Rules adjust base rates for seasons, weekends and long rentals."
              />
            )}
          </div>
        </TabsContent>

        <TabsContent value="fees">
          <div className="grid gap-4">
            {canEdit && (
              <CollapsibleForm
                title="New fee type"
                triggerLabel="Add fee type"
                action={createFeeType}
                submitLabel="Create fee"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="fee-code">Code *</Label>
                    <Input
                      id="fee-code"
                      name="code"
                      placeholder="lowercase_with_underscores"
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="fee-name">Name *</Label>
                    <Input id="fee-name" name="name" required />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="fee-calc">Calculation</Label>
                    <Select name="calculation_type" defaultValue="flat">
                      <SelectTrigger id="fee-calc" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="flat">Flat</SelectItem>
                        <SelectItem value="per_day">Per day</SelectItem>
                        <SelectItem value="per_mile">Per mile</SelectItem>
                        <SelectItem value="percentage">Percentage</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="fee-amount">Default amount</Label>
                    <Input
                      id="fee-amount"
                      name="default_amount"
                      type="number"
                      step="0.01"
                      min={0}
                      defaultValue={0}
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="fee-description">Description</Label>
                  <Input id="fee-description" name="description" />
                </div>
                <div className="flex items-center gap-3">
                  <Checkbox id="fee-taxable" name="is_taxable" />
                  <Label htmlFor="fee-taxable" className="font-normal">
                    Taxable
                  </Label>
                </div>
              </CollapsibleForm>
            )}

            {fees && fees.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left">
                    <tr>
                      <th className="p-3 font-medium">Fee</th>
                      <th className="p-3 font-medium">Code</th>
                      <th className="p-3 font-medium">Calculation</th>
                      <th className="p-3 font-medium">Default</th>
                      <th className="p-3 font-medium">Taxable</th>
                      <th className="p-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {fees.map((fee) => (
                      <tr key={fee.id}>
                        <td className="p-3 font-medium">{fee.name}</td>
                        <td className="p-3 font-mono text-xs text-muted-foreground">
                          {fee.code}
                        </td>
                        <td className="p-3">{formatEnumLabel(fee.calculation_type)}</td>
                        <td className="p-3">{formatCurrency(Number(fee.default_amount))}</td>
                        <td className="p-3">{fee.is_taxable ? "Yes" : "No"}</td>
                        <td className="p-3">
                          {canEdit ? (
                            <ToggleActive
                              id={fee.id}
                              isActive={fee.is_active}
                              action={toggleFeeType}
                              label={`Toggle ${fee.name}`}
                            />
                          ) : fee.is_active ? (
                            "Yes"
                          ) : (
                            "No"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No fee types configured." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="mileage">
          <div className="grid gap-4">
            {canEdit && (
              <CollapsibleForm
                title="New mileage rate"
                triggerLabel="Add mileage rate"
                action={createMileageRate}
                submitLabel="Create rate"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="mileage-location">Location (optional)</Label>
                    <Select name="location_id">
                      <SelectTrigger id="mileage-location" className="w-full">
                        <SelectValue placeholder="All locations" />
                      </SelectTrigger>
                      <SelectContent>
                        {(locations ?? []).map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="mileage-category">Category (optional)</Label>
                    <Select name="trailer_category_id">
                      <SelectTrigger id="mileage-category" className="w-full">
                        <SelectValue placeholder="All categories" />
                      </SelectTrigger>
                      <SelectContent>
                        {(categories ?? []).map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-4">
                  <div className="grid gap-2">
                    <Label htmlFor="mileage-rate">Rate per mile *</Label>
                    <Input
                      id="mileage-rate"
                      name="rate_per_mile"
                      type="number"
                      step="0.01"
                      min={0}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="mileage-min">Minimum charge</Label>
                    <Input
                      id="mileage-min"
                      name="minimum_charge"
                      type="number"
                      step="0.01"
                      min={0}
                      defaultValue={0}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="mileage-from">Effective from *</Label>
                    <Input id="mileage-from" name="effective_from" type="date" required />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="mileage-to">Effective to</Label>
                    <Input id="mileage-to" name="effective_to" type="date" />
                  </div>
                </div>
              </CollapsibleForm>
            )}

            {mileage && mileage.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left">
                    <tr>
                      <th className="p-3 font-medium">Location</th>
                      <th className="p-3 font-medium">Rate / mile</th>
                      <th className="p-3 font-medium">Minimum</th>
                      <th className="p-3 font-medium">Effective</th>
                      <th className="p-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {mileage.map((rate) => (
                      <tr key={rate.id}>
                        <td className="p-3">{rate.locations?.name ?? "All locations"}</td>
                        <td className="p-3 font-medium">
                          {formatCurrency(Number(rate.rate_per_mile))}
                        </td>
                        <td className="p-3">{formatCurrency(Number(rate.minimum_charge))}</td>
                        <td className="p-3 text-muted-foreground">
                          {formatDate(rate.effective_from)}
                          {rate.effective_to ? ` – ${formatDate(rate.effective_to)}` : " onward"}
                        </td>
                        <td className="p-3">
                          {canEdit ? (
                            <ToggleActive
                              id={rate.id}
                              isActive={rate.is_active}
                              action={toggleMileageRate}
                              label="Toggle mileage rate"
                            />
                          ) : rate.is_active ? (
                            "Yes"
                          ) : (
                            "No"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No mileage rates configured." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="delivery">
          <div className="grid gap-4">
            {canEdit && (
              <CollapsibleForm
                title="New delivery zone"
                triggerLabel="Add delivery zone"
                action={createDeliveryZone}
                submitLabel="Create zone"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="zone-location">Location *</Label>
                    <Select name="location_id" defaultValue={locations?.[0]?.id}>
                      <SelectTrigger id="zone-location" className="w-full">
                        <SelectValue placeholder="Select a location" />
                      </SelectTrigger>
                      <SelectContent>
                        {(locations ?? []).map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="zone-name">Zone name *</Label>
                    <Input id="zone-name" name="name" required />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-5">
                  <div className="grid gap-2">
                    <Label htmlFor="zone-from">From (mi)</Label>
                    <Input
                      id="zone-from"
                      name="radius_from"
                      type="number"
                      step="0.1"
                      min={0}
                      defaultValue={0}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="zone-to">To (mi) *</Label>
                    <Input
                      id="zone-to"
                      name="radius_to"
                      type="number"
                      step="0.1"
                      min={0.1}
                      required
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="zone-flat">Flat fee</Label>
                    <Input
                      id="zone-flat"
                      name="flat_fee"
                      type="number"
                      step="0.01"
                      min={0}
                      defaultValue={0}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="zone-per-mile">Per-mile fee</Label>
                    <Input
                      id="zone-per-mile"
                      name="per_mile_fee"
                      type="number"
                      step="0.01"
                      min={0}
                      defaultValue={0}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="zone-min">Minimum fee</Label>
                    <Input
                      id="zone-min"
                      name="minimum_fee"
                      type="number"
                      step="0.01"
                      min={0}
                      defaultValue={0}
                    />
                  </div>
                </div>
              </CollapsibleForm>
            )}

            {zones && zones.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left">
                    <tr>
                      <th className="p-3 font-medium">Zone</th>
                      <th className="p-3 font-medium">Location</th>
                      <th className="p-3 font-medium">Distance</th>
                      <th className="p-3 font-medium">Flat</th>
                      <th className="p-3 font-medium">Per mile</th>
                      <th className="p-3 font-medium">Minimum</th>
                      <th className="p-3 font-medium">Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {zones.map((zone) => (
                      <tr key={zone.id}>
                        <td className="p-3 font-medium">{zone.name}</td>
                        <td className="p-3 text-muted-foreground">
                          {zone.locations?.name ?? "—"}
                        </td>
                        <td className="p-3">
                          {Number(zone.radius_from)}–{Number(zone.radius_to)} mi
                        </td>
                        <td className="p-3">{formatCurrency(Number(zone.flat_fee))}</td>
                        <td className="p-3">{formatCurrency(Number(zone.per_mile_fee))}</td>
                        <td className="p-3">{formatCurrency(Number(zone.minimum_fee))}</td>
                        <td className="p-3">
                          {canEdit ? (
                            <ToggleActive
                              id={zone.id}
                              isActive={zone.is_active}
                              action={toggleDeliveryZone}
                              label={`Toggle ${zone.name}`}
                            />
                          ) : zone.is_active ? (
                            "Yes"
                          ) : (
                            "No"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No delivery zones configured." />
            )}
          </div>
        </TabsContent>

        <TabsContent value="preview">
          <PricingPreview
            trailers={(trailers ?? []).map((trailer) => ({
              id: trailer.id,
              name: trailer.name,
              unit_number: trailer.unit_number,
            }))}
            deliveryZones={(zones ?? []).map((zone) => ({
              id: zone.id,
              name: zone.name,
            }))}
          />
        </TabsContent>
      </Tabs>
    </>
  )
}
