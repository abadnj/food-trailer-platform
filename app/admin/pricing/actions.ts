"use server"

import { revalidatePath } from "next/cache"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { auditLog } from "@/lib/db/logging"
import {
  deliveryZoneSchema,
  feeTypeSchema,
  mileageRateSchema,
  pricingRuleSchema,
} from "@/lib/validation/pricing"

export interface PricingActionState {
  error?: string
  success?: string
}

export async function createPricingRule(
  _prev: PricingActionState,
  formData: FormData
): Promise<PricingActionState> {
  await assertPermission("pricing.edit")

  const parsed = pricingRuleSchema.safeParse({
    name: formData.get("name"),
    rule_type: formData.get("rule_type"),
    trailer_id: formData.get("trailer_id") ?? "",
    trailer_category_id: formData.get("trailer_category_id") ?? "",
    location_id: formData.get("location_id") ?? "",
    start_date: formData.get("start_date") ?? "",
    end_date: formData.get("end_date") ?? "",
    minimum_days: formData.get("minimum_days") ?? "",
    maximum_days: formData.get("maximum_days") ?? "",
    adjustment_type: formData.get("adjustment_type"),
    adjustment_value: formData.get("adjustment_value"),
    priority: formData.get("priority") || 100,
    stackable: formData.get("stackable") === "on",
    is_active: formData.get("is_active") !== "off",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const { error } = await supabase.from("pricing_rules").insert({
    name: data.name,
    rule_type: data.rule_type,
    trailer_id: data.trailer_id || null,
    trailer_category_id: data.trailer_category_id || null,
    location_id: data.location_id || null,
    start_date: data.start_date || null,
    end_date: data.end_date || null,
    minimum_days: data.minimum_days ?? null,
    maximum_days: data.maximum_days ?? null,
    adjustment_type: data.adjustment_type,
    adjustment_value: data.adjustment_value,
    priority: data.priority,
    stackable: data.stackable,
    is_active: data.is_active,
  })

  if (error) {
    console.error("Pricing rule create failed:", error.message)
    return { error: "We couldn't create that rule. Please try again." }
  }

  await auditLog({
    action: "pricing.rule_created",
    entityType: "pricing_rule",
    newValues: { name: data.name, rule_type: data.rule_type },
  })

  revalidatePath("/admin/pricing")
  return { success: "Pricing rule created." }
}

export async function togglePricingRule(ruleId: string, isActive: boolean) {
  await assertPermission("pricing.edit")

  const supabase = await createClient()
  await supabase
    .from("pricing_rules")
    .update({ is_active: isActive })
    .eq("id", ruleId)

  await auditLog({
    action: "pricing.rule_toggled",
    entityType: "pricing_rule",
    entityId: ruleId,
    newValues: { is_active: isActive },
  })

  revalidatePath("/admin/pricing")
}

export async function createFeeType(
  _prev: PricingActionState,
  formData: FormData
): Promise<PricingActionState> {
  await assertPermission("pricing.edit")

  const parsed = feeTypeSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    calculation_type: formData.get("calculation_type") ?? "flat",
    default_amount: formData.get("default_amount") ?? 0,
    is_taxable: formData.get("is_taxable") === "on",
    is_active: formData.get("is_active") !== "off",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("fee_types").insert({
    ...parsed.data,
    description: parsed.data.description || null,
  })

  if (error) {
    console.error("Fee type create failed:", error.message)
    return {
      error:
        error.code === "23505"
          ? "That fee code already exists."
          : "We couldn't create that fee. Please try again.",
    }
  }

  await auditLog({
    action: "pricing.fee_created",
    entityType: "fee_type",
    newValues: { code: parsed.data.code },
  })

  revalidatePath("/admin/pricing")
  return { success: "Fee type created." }
}

export async function toggleFeeType(feeId: string, isActive: boolean) {
  await assertPermission("pricing.edit")

  const supabase = await createClient()
  await supabase.from("fee_types").update({ is_active: isActive }).eq("id", feeId)
  revalidatePath("/admin/pricing")
}

export async function createMileageRate(
  _prev: PricingActionState,
  formData: FormData
): Promise<PricingActionState> {
  await assertPermission("pricing.edit")

  const parsed = mileageRateSchema.safeParse({
    location_id: formData.get("location_id") ?? "",
    trailer_category_id: formData.get("trailer_category_id") ?? "",
    rate_per_mile: formData.get("rate_per_mile"),
    minimum_charge: formData.get("minimum_charge") ?? 0,
    effective_from: formData.get("effective_from"),
    effective_to: formData.get("effective_to") ?? "",
    is_active: formData.get("is_active") !== "off",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const data = parsed.data
  const supabase = await createClient()
  const { error } = await supabase.from("mileage_rates").insert({
    location_id: data.location_id || null,
    trailer_category_id: data.trailer_category_id || null,
    rate_per_mile: data.rate_per_mile,
    minimum_charge: data.minimum_charge,
    effective_from: data.effective_from,
    effective_to: data.effective_to || null,
    is_active: data.is_active,
  })

  if (error) {
    console.error("Mileage rate create failed:", error.message)
    return { error: "We couldn't create that rate. Please try again." }
  }

  revalidatePath("/admin/pricing")
  return { success: "Mileage rate created." }
}

export async function toggleMileageRate(rateId: string, isActive: boolean) {
  await assertPermission("pricing.edit")

  const supabase = await createClient()
  await supabase.from("mileage_rates").update({ is_active: isActive }).eq("id", rateId)
  revalidatePath("/admin/pricing")
}

export async function createDeliveryZone(
  _prev: PricingActionState,
  formData: FormData
): Promise<PricingActionState> {
  await assertPermission("pricing.edit")

  const parsed = deliveryZoneSchema.safeParse({
    location_id: formData.get("location_id"),
    name: formData.get("name"),
    radius_from: formData.get("radius_from") ?? 0,
    radius_to: formData.get("radius_to"),
    flat_fee: formData.get("flat_fee") ?? 0,
    per_mile_fee: formData.get("per_mile_fee") ?? 0,
    minimum_fee: formData.get("minimum_fee") ?? 0,
    is_active: formData.get("is_active") !== "off",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("delivery_zones").insert(parsed.data)

  if (error) {
    console.error("Delivery zone create failed:", error.message)
    return { error: "We couldn't create that zone. Please try again." }
  }

  revalidatePath("/admin/pricing")
  revalidatePath("/delivery-areas")
  return { success: "Delivery zone created." }
}

export async function toggleDeliveryZone(zoneId: string, isActive: boolean) {
  await assertPermission("pricing.edit")

  const supabase = await createClient()
  await supabase.from("delivery_zones").update({ is_active: isActive }).eq("id", zoneId)
  revalidatePath("/admin/pricing")
  revalidatePath("/delivery-areas")
}
