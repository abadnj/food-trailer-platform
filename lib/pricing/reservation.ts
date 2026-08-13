import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import type { Json } from "@/types/database"
import {
  calculateRentalEstimate,
  rentalDayCount,
  type PricingRule,
  type RentalEstimate,
} from "@/lib/pricing"
import {
  calculateDeliveryQuote,
  findDeliveryZone,
  findMileageRate,
  pickupQuote,
  type DeliveryQuote,
  type DeliveryZone,
  type MileageRate,
} from "@/lib/pricing/delivery"

/**
 * Authoritative pricing for a reservation.
 *
 * This is the only place reservation money is decided. It reads rates, rules,
 * zones and mileage from the database and returns both the totals and an
 * explainable breakdown. Nothing here accepts a figure from a client: the caller
 * supplies identifiers and a distance, never an amount.
 *
 * The breakdown doubles as the source for rental line items — conversion replays
 * these items rather than recomputing, so the customer is charged exactly the
 * figures they reviewed.
 */

export interface ReservationPricingItem {
  item_type:
    | "trailer_rental"
    | "cleaning"
    | "delivery"
    | "mileage"
    | "equipment"
    | "discount"
    | "tax"
    | "other"
  description: string
  quantity: number
  unit_price: number
  total: number
  sort_order: number
  metadata?: Record<string, unknown>
}

export interface ReservationPricing {
  rentalDays: number
  estimatedSubtotal: number
  discountsTotal: number
  feesTotal: number
  taxesTotal: number
  depositRequired: number
  estimatedTotal: number
  currency: string
  delivery: DeliveryQuote
  estimate: RentalEstimate
  items: ReservationPricingItem[]
  /** Stored on the reservation so any figure can be explained after the fact. */
  breakdown: Json
}

/**
 * jsonb columns store JSON, so the breakdown is converted through JSON rather
 * than cast. This drops undefined exactly as Postgres would, so what is typed
 * here is what is actually stored.
 */
function toJson<T>(value: T): Json {
  return JSON.parse(JSON.stringify(value)) as Json
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function isoDate(value: string | Date): string {
  return (value instanceof Date ? value.toISOString() : value).slice(0, 10)
}

export async function priceReservation(input: {
  trailerId: string
  startAt: string | Date
  endAt: string | Date
  fulfillment: "pickup" | "delivery"
  deliveryMiles?: number | null
}): Promise<
  { ok: true; pricing: ReservationPricing } | { ok: false; reason: string }
> {
  const admin = createAdminClient()

  const startDate = isoDate(input.startAt)
  const endDate = isoDate(input.endAt)

  const { data: trailer, error } = await admin
    .from("trailers")
    .select(
      "id, location_id, trailer_category_id, daily_rate, weekly_rate, monthly_rate, security_deposit, cleaning_fee, minimum_rental_days, rental_enabled"
    )
    .eq("id", input.trailerId)
    .is("deleted_at", null)
    .maybeSingle()

  if (error || !trailer) {
    return { ok: false, reason: "Trailer not found." }
  }
  if (!trailer.rental_enabled) {
    return { ok: false, reason: "This trailer is not available for rent." }
  }
  if (!trailer.daily_rate) {
    return { ok: false, reason: "Pricing is not published for this trailer." }
  }

  const [{ data: ruleRows }, { data: zoneRows }, { data: rateRows }, { data: settingRows }] =
    await Promise.all([
      admin.from("pricing_rules").select("*").eq("is_active", true),
      admin
        .from("delivery_zones")
        .select("*")
        .eq("is_active", true)
        .eq("location_id", trailer.location_id),
      admin.from("mileage_rates").select("*").eq("is_active", true),
      admin
        .from("system_settings")
        .select("key, value")
        .in("key", ["delivery_round_trip"]),
    ])

  const rules: PricingRule[] = (ruleRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    ruleType: row.rule_type,
    trailerId: row.trailer_id,
    trailerCategoryId: row.trailer_category_id,
    locationId: row.location_id,
    startDate: row.start_date,
    endDate: row.end_date,
    dayOfWeek: row.day_of_week,
    minimumDays: row.minimum_days,
    maximumDays: row.maximum_days,
    adjustmentType: row.adjustment_type,
    adjustmentValue: Number(row.adjustment_value),
    priority: row.priority,
    stackable: row.stackable,
    isActive: row.is_active,
  }))

  const estimate = calculateRentalEstimate({
    rates: {
      dailyRate: Number(trailer.daily_rate),
      weeklyRate: trailer.weekly_rate ? Number(trailer.weekly_rate) : null,
      monthlyRate: trailer.monthly_rate ? Number(trailer.monthly_rate) : null,
      securityDeposit: Number(trailer.security_deposit ?? 0),
      cleaningFee: Number(trailer.cleaning_fee ?? 0),
      minimumRentalDays: trailer.minimum_rental_days,
    },
    rules,
    trailerId: trailer.id,
    trailerCategoryId: trailer.trailer_category_id,
    locationId: trailer.location_id,
    startDate,
    endDate,
  })

  // Delivery
  let delivery: DeliveryQuote
  if (input.fulfillment === "delivery") {
    const miles = Number(input.deliveryMiles ?? 0)
    const zones: DeliveryZone[] = (zoneRows ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      radiusFrom: Number(row.radius_from),
      radiusTo: Number(row.radius_to),
      flatFee: Number(row.flat_fee),
      perMileFee: Number(row.per_mile_fee),
      minimumFee: Number(row.minimum_fee),
      isActive: row.is_active,
    }))
    const mileageRates: MileageRate[] = (rateRows ?? []).map((row) => ({
      id: row.id,
      locationId: row.location_id,
      trailerCategoryId: row.trailer_category_id,
      ratePerMile: Number(row.rate_per_mile),
      minimumCharge: Number(row.minimum_charge),
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
      isActive: row.is_active,
    }))

    const roundTrip =
      (settingRows ?? []).find((s) => s.key === "delivery_round_trip")?.value !==
      false

    delivery = calculateDeliveryQuote({
      miles,
      zone: findDeliveryZone(zones, miles),
      mileageRate: findMileageRate(mileageRates, {
        locationId: trailer.location_id,
        trailerCategoryId: trailer.trailer_category_id,
        onDate: startDate,
      }),
      roundTrip,
    })
  } else {
    delivery = pickupQuote()
  }

  // Line items, in the order a customer reads them.
  const items: ReservationPricingItem[] = []
  let order = 0

  items.push({
    item_type: "trailer_rental",
    description: estimate.baseDescription || `${estimate.rentalDays} days`,
    quantity: estimate.rentalDays,
    unit_price:
      estimate.rentalDays > 0
        ? round2(estimate.baseSubtotal / estimate.rentalDays)
        : 0,
    total: estimate.baseSubtotal,
    sort_order: order++,
    metadata: { base_description: estimate.baseDescription },
  })

  for (const rule of estimate.appliedRules) {
    items.push({
      item_type: rule.amount < 0 ? "discount" : "other",
      description: rule.name,
      quantity: 1,
      unit_price: rule.amount,
      total: rule.amount,
      sort_order: order++,
      metadata: { pricing_rule_id: rule.id },
    })
  }

  for (const fee of estimate.fees) {
    items.push({
      item_type: fee.code === "cleaning" ? "cleaning" : "other",
      description: fee.name,
      quantity: 1,
      unit_price: fee.amount,
      total: fee.amount,
      sort_order: order++,
      metadata: { fee_code: fee.code },
    })
  }

  if (delivery.total > 0) {
    items.push({
      item_type: "delivery",
      description: `Delivery — ${delivery.description}`,
      quantity: 1,
      unit_price: delivery.total,
      total: delivery.total,
      sort_order: order++,
      metadata: {
        zone_id: delivery.zoneId,
        miles: delivery.miles,
        charged_miles: delivery.chargedMiles,
        per_mile_fee: delivery.perMileFee,
        flat_fee: delivery.flatFee,
        round_trip: delivery.roundTrip,
        minimum_applied: delivery.minimumApplied,
      },
    })
  }

  const feesTotal = round2(estimate.feesTotal + delivery.total)
  // The deposit is refundable and tracked separately from rental revenue, but it
  // is still part of what the customer pays up front, so it belongs in the total.
  const estimatedTotal = round2(
    estimate.subtotal + feesTotal + estimate.taxTotal + estimate.depositAmount
  )

  const pricing: ReservationPricing = {
    rentalDays: estimate.rentalDays,
    estimatedSubtotal: estimate.subtotal,
    discountsTotal: estimate.discountTotal,
    feesTotal,
    taxesTotal: estimate.taxTotal,
    depositRequired: estimate.depositAmount,
    estimatedTotal,
    currency: "USD",
    delivery,
    estimate,
    items,
    breakdown: toJson({
      rate_basis: estimate.baseDescription,
      rental_days: estimate.rentalDays,
      day_count_model: "inclusive calendar days",
      base_subtotal: estimate.baseSubtotal,
      applied_rules: estimate.appliedRules,
      discount_total: estimate.discountTotal,
      subtotal: estimate.subtotal,
      fees: estimate.fees,
      delivery,
      fees_total: feesTotal,
      taxes_total: estimate.taxTotal,
      deposit: estimate.depositAmount,
      total: estimatedTotal,
      items,
      priced_at: new Date().toISOString(),
    }),
  }

  return { ok: true, pricing }
}

/**
 * Writes authoritative pricing onto a reservation.
 *
 * Uses the service-role client deliberately: customers have no UPDATE policy on
 * reservations, so this is the only path that can set money columns, and it runs
 * only on the server with figures this module computed.
 */
export async function applyReservationPricing(
  reservationId: string,
  pricing: ReservationPricing
): Promise<{ ok: boolean; reason?: string }> {
  const admin = createAdminClient()

  const { error } = await admin
    .from("reservations")
    .update({
      estimated_subtotal: pricing.estimatedSubtotal,
      discounts_total: pricing.discountsTotal,
      fees_total: pricing.feesTotal,
      taxes_total: pricing.taxesTotal,
      deposit_required: pricing.depositRequired,
      estimated_total: pricing.estimatedTotal,
      currency: pricing.currency,
      pricing_breakdown: pricing.breakdown,
      deposit_status: pricing.depositRequired > 0 ? "required" : "not_required",
    })
    .eq("id", reservationId)

  if (error) {
    console.error("Reservation pricing update failed:", error.message)
    return { ok: false, reason: "We couldn't price this reservation." }
  }

  return { ok: true }
}

export { rentalDayCount }
