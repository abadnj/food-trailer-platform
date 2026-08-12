"use server"

import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { estimateRental } from "@/lib/pricing/server"
import { round2 } from "@/lib/quotes/totals"
import type { FeeLine } from "@/lib/pricing"

const previewSchema = z
  .object({
    trailer_id: z.guid("Select a trailer."),
    start_date: z.iso.date("Select a start date."),
    end_date: z.iso.date("Select an end date."),
    delivery_zone_id: z.guid().optional().or(z.literal("")),
    mileage: z.preprocess(
      (value) =>
        value === "" || value === null || value === undefined
          ? undefined
          : Number(value),
      z.number().min(0).optional()
    ),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after the start date.",
    path: ["end_date"],
  })

export interface PricingPreviewState {
  error?: string
  result?: {
    trailerName: string
    rentalDays: number
    baseDescription: string
    baseSubtotal: number
    appliedRules: { id: string; name: string; amount: number }[]
    subtotal: number
    fees: FeeLine[]
    feesTotal: number
    depositAmount: number
    total: number
    minimumRentalDays: number
    belowMinimum: boolean
  }
}

/**
 * Internal pricing preview.
 *
 * Deliberately calls the same `estimateRental` used by the public site rather
 * than reimplementing the maths, so an operator's preview can never disagree
 * with what a customer is quoted. Delivery and mileage are layered on as extra
 * fee lines using the configured delivery zone.
 */
export async function previewPricing(
  _prev: PricingPreviewState,
  formData: FormData
): Promise<PricingPreviewState> {
  await assertPermission("pricing.view")

  const parsed = previewSchema.safeParse({
    trailer_id: formData.get("trailer_id"),
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
    delivery_zone_id: formData.get("delivery_zone_id") ?? "",
    mileage: formData.get("mileage") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the inputs." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const extraFees: FeeLine[] = []

  if (data.delivery_zone_id) {
    const { data: zone } = await supabase
      .from("delivery_zones")
      .select("name, flat_fee, per_mile_fee, minimum_fee")
      .eq("id", data.delivery_zone_id)
      .maybeSingle()

    if (zone) {
      const flat = Number(zone.flat_fee)
      const perMile = Number(zone.per_mile_fee)
      const minimum = Number(zone.minimum_fee)
      const miles = data.mileage ?? 0

      // Flat-rate zones charge the flat fee; per-mile zones charge by distance
      // but never below the zone minimum.
      const computed = flat > 0 ? flat : round2(perMile * miles)
      const amount = Math.max(computed, minimum)

      extraFees.push({
        code: "delivery",
        name: `Delivery — ${zone.name}${perMile > 0 && miles > 0 ? ` (${miles} mi)` : ""}`,
        amount: round2(amount),
      })
    }
  }

  try {
    const priced = await estimateRental({
      trailerId: data.trailer_id,
      startDate: data.start_date,
      endDate: data.end_date,
    })

    if (!priced.ok) {
      return { error: priced.reason }
    }

    const { data: trailer } = await supabase
      .from("trailers")
      .select("name")
      .eq("id", data.trailer_id)
      .maybeSingle()

    const estimate = priced.estimate
    const combinedFees = [...estimate.fees, ...extraFees]
    const feesTotal = round2(
      combinedFees.reduce((sum, fee) => sum + fee.amount, 0)
    )

    return {
      result: {
        trailerName: trailer?.name ?? "Trailer",
        rentalDays: estimate.rentalDays,
        baseDescription: estimate.baseDescription,
        baseSubtotal: estimate.baseSubtotal,
        appliedRules: estimate.appliedRules,
        subtotal: estimate.subtotal,
        fees: combinedFees,
        feesTotal,
        depositAmount: estimate.depositAmount,
        total: round2(estimate.subtotal + feesTotal + estimate.depositAmount),
        minimumRentalDays: priced.minimumRentalDays,
        belowMinimum: estimate.rentalDays < priced.minimumRentalDays,
      },
    }
  } catch (err) {
    console.error("Pricing preview failed:", err)
    return { error: "We couldn't calculate a preview. Please try again." }
  }
}
