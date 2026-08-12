import "server-only"

import { createClient } from "@/lib/supabase/server"
import {
  calculateRentalEstimate,
  type PricingRule,
  type RentalEstimate,
} from "@/lib/pricing"

/**
 * Loads trailer rates and applicable pricing rules from the database, then
 * computes the estimate. All totals originate here — never from the client.
 */
export async function estimateRental(input: {
  trailerId: string
  startDate: string
  endDate: string
}): Promise<
  | { ok: true; estimate: RentalEstimate; minimumRentalDays: number }
  | { ok: false; reason: string }
> {
  const supabase = await createClient()

  const { data: trailer, error } = await supabase
    .from("trailers")
    .select(
      "id, location_id, trailer_category_id, daily_rate, weekly_rate, monthly_rate, security_deposit, cleaning_fee, minimum_rental_days, rental_enabled, website_visible"
    )
    .eq("id", input.trailerId)
    .is("deleted_at", null)
    .maybeSingle()

  if (error || !trailer) {
    return { ok: false, reason: "Trailer not found." }
  }
  if (!trailer.rental_enabled || !trailer.website_visible) {
    return { ok: false, reason: "This trailer is not available for rent." }
  }
  if (!trailer.daily_rate) {
    return { ok: false, reason: "Pricing is not published for this trailer." }
  }

  // Pricing rules are staff-readable only; the estimate runs on the server, so
  // load them with the same client and tolerate an empty set for anonymous
  // visitors (base rates still apply).
  const { data: ruleRows } = await supabase
    .from("pricing_rules")
    .select("*")
    .eq("is_active", true)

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
    startDate: input.startDate,
    endDate: input.endDate,
  })

  return {
    ok: true,
    estimate,
    minimumRentalDays: trailer.minimum_rental_days,
  }
}
