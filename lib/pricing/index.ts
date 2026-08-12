/**
 * Pricing engine for rental estimates.
 *
 * Pure functions only — no database access — so the calculation is unit
 * testable and reusable from server actions, RPCs or future booking flows.
 * Server code loads the trailer, matching pricing rules and fees, then calls
 * calculateRentalEstimate(). Totals are always computed server-side; client
 * submitted totals are never trusted.
 */

export interface TrailerRates {
  dailyRate: number
  weeklyRate: number | null
  monthlyRate: number | null
  securityDeposit: number
  cleaningFee: number
  minimumRentalDays: number
}

export interface PricingRule {
  id: string
  name: string
  ruleType:
    | "seasonal"
    | "weekend"
    | "holiday"
    | "promotion"
    | "long_term_discount"
    | "custom"
  trailerId: string | null
  trailerCategoryId: string | null
  locationId: string | null
  startDate: string | null // ISO date
  endDate: string | null
  dayOfWeek: number[] | null // 0 = Sunday
  minimumDays: number | null
  maximumDays: number | null
  adjustmentType: "fixed_amount" | "percentage" | "rate_override"
  adjustmentValue: number
  priority: number
  stackable: boolean
  isActive: boolean
}

export interface FeeLine {
  code: string
  name: string
  amount: number
}

export interface RentalEstimate {
  rentalDays: number
  baseSubtotal: number
  /** Base rate breakdown before rule adjustments. */
  baseDescription: string
  appliedRules: { id: string; name: string; amount: number }[]
  discountTotal: number
  subtotal: number
  fees: FeeLine[]
  feesTotal: number
  taxTotal: number
  depositAmount: number
  total: number
}

/** Inclusive day count for a rental from start date to end date. */
export function rentalDayCount(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`)
  const end = new Date(`${endDate}T00:00:00Z`)
  const ms = end.getTime() - start.getTime()
  if (Number.isNaN(ms) || ms < 0) return 0
  return Math.round(ms / 86_400_000) + 1
}

/**
 * Best-rate base price: fills the duration with the cheapest combination of
 * monthly (30d), weekly (7d) and daily rates, never charging more than the
 * plain daily total.
 */
export function calculateBaseRate(
  days: number,
  rates: Pick<TrailerRates, "dailyRate" | "weeklyRate" | "monthlyRate">
): { amount: number; description: string } {
  if (days <= 0) return { amount: 0, description: "" }

  let remaining = days
  let amount = 0
  const parts: string[] = []

  if (rates.monthlyRate && rates.monthlyRate > 0) {
    const months = Math.floor(remaining / 30)
    if (months > 0 && rates.monthlyRate < rates.dailyRate * 30) {
      amount += months * rates.monthlyRate
      remaining -= months * 30
      parts.push(`${months} month${months > 1 ? "s" : ""}`)
    }
  }

  if (rates.weeklyRate && rates.weeklyRate > 0) {
    const weeks = Math.floor(remaining / 7)
    if (weeks > 0 && rates.weeklyRate < rates.dailyRate * 7) {
      amount += weeks * rates.weeklyRate
      remaining -= weeks * 7
      parts.push(`${weeks} week${weeks > 1 ? "s" : ""}`)
    }
  }

  if (remaining > 0) {
    amount += remaining * rates.dailyRate
    parts.push(`${remaining} day${remaining > 1 ? "s" : ""}`)
  }

  // Never charge more than the straight daily price.
  const straightDaily = days * rates.dailyRate
  if (straightDaily > 0 && straightDaily < amount) {
    return { amount: straightDaily, description: `${days} days at daily rate` }
  }

  return { amount, description: parts.join(" + ") }
}

/** Whether a rule applies to the given rental request. */
export function ruleApplies(
  rule: PricingRule,
  ctx: {
    trailerId: string
    trailerCategoryId: string | null
    locationId: string
    startDate: string
    endDate: string
    rentalDays: number
  }
): boolean {
  if (!rule.isActive) return false
  if (rule.trailerId && rule.trailerId !== ctx.trailerId) return false
  if (
    rule.trailerCategoryId &&
    rule.trailerCategoryId !== ctx.trailerCategoryId
  ) {
    return false
  }
  if (rule.locationId && rule.locationId !== ctx.locationId) return false
  if (rule.minimumDays && ctx.rentalDays < rule.minimumDays) return false
  if (rule.maximumDays && ctx.rentalDays > rule.maximumDays) return false
  if (rule.startDate && ctx.endDate < rule.startDate) return false
  if (rule.endDate && ctx.startDate > rule.endDate) return false

  if (rule.dayOfWeek && rule.dayOfWeek.length > 0) {
    // Applies when any rental day falls on a listed weekday.
    const start = new Date(`${ctx.startDate}T00:00:00Z`)
    let matches = false
    for (let i = 0; i < ctx.rentalDays; i++) {
      const day = new Date(start.getTime() + i * 86_400_000).getUTCDay()
      if (rule.dayOfWeek.includes(day)) {
        matches = true
        break
      }
    }
    if (!matches) return false
  }

  return true
}

/**
 * Calculates a full rental estimate.
 *
 * Rule application order: rate_override rules (lowest priority number wins)
 * replace the base subtotal; then stackable percentage/fixed rules apply in
 * priority order; non-stackable rules only apply when they are the single
 * highest-priority adjustment.
 */
export function calculateRentalEstimate(input: {
  rates: TrailerRates
  rules: PricingRule[]
  extraFees?: FeeLine[]
  trailerId: string
  trailerCategoryId: string | null
  locationId: string
  startDate: string
  endDate: string
  taxRate?: number
}): RentalEstimate {
  const rentalDays = rentalDayCount(input.startDate, input.endDate)
  const base = calculateBaseRate(rentalDays, input.rates)

  const ctx = {
    trailerId: input.trailerId,
    trailerCategoryId: input.trailerCategoryId,
    locationId: input.locationId,
    startDate: input.startDate,
    endDate: input.endDate,
    rentalDays,
  }

  const applicable = input.rules
    .filter((r) => ruleApplies(r, ctx))
    .sort((a, b) => a.priority - b.priority)

  let subtotal = base.amount
  const appliedRules: RentalEstimate["appliedRules"] = []

  // 1. Rate overrides: the highest-priority (lowest number) override wins.
  const override = applicable.find((r) => r.adjustmentType === "rate_override")
  if (override) {
    subtotal = override.adjustmentValue * rentalDays
    appliedRules.push({
      id: override.id,
      name: override.name,
      amount: subtotal - base.amount,
    })
  }

  // 2. Adjustments (percentage / fixed_amount).
  const adjustments = applicable.filter(
    (r) => r.adjustmentType !== "rate_override"
  )
  const stackable = adjustments.filter((r) => r.stackable)
  const nonStackable = adjustments.filter((r) => !r.stackable)

  // Non-stackable: only the single highest-priority one applies.
  const toApply: PricingRule[] = [...stackable]
  if (nonStackable.length > 0) {
    toApply.push(nonStackable[0])
  }
  toApply.sort((a, b) => a.priority - b.priority)

  for (const rule of toApply) {
    const amount =
      rule.adjustmentType === "percentage"
        ? round2(subtotal * (rule.adjustmentValue / 100))
        : rule.adjustmentValue
    subtotal = round2(subtotal + amount)
    appliedRules.push({ id: rule.id, name: rule.name, amount })
  }

  subtotal = Math.max(0, subtotal)

  const discountTotal = round2(
    Math.abs(
      appliedRules
        .filter((r) => r.amount < 0)
        .reduce((sum, r) => sum + r.amount, 0)
    )
  )

  const fees: FeeLine[] = []
  if (input.rates.cleaningFee > 0) {
    fees.push({ code: "cleaning", name: "Cleaning fee", amount: input.rates.cleaningFee })
  }
  for (const fee of input.extraFees ?? []) {
    fees.push(fee)
  }
  const feesTotal = round2(fees.reduce((sum, f) => sum + f.amount, 0))

  const taxTotal = round2((subtotal + feesTotal) * (input.taxRate ?? 0))
  const depositAmount = input.rates.securityDeposit
  const total = round2(subtotal + feesTotal + taxTotal + depositAmount)

  return {
    rentalDays,
    baseSubtotal: round2(base.amount),
    baseDescription: base.description,
    appliedRules,
    discountTotal,
    subtotal: round2(subtotal),
    fees,
    feesTotal,
    taxTotal,
    depositAmount,
    total,
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}
