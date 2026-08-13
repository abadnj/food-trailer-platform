/**
 * Delivery and mileage pricing.
 *
 * Pure functions over configuration rows — no rates are hard-coded here, so
 * changing what a customer is charged is a data change, not a code change.
 *
 * Distance is an input, never invented. Phase 2 has no geocoding integration,
 * so the mileage figure comes from a delivery zone's configured radius or from
 * an explicit staff entry. A guessed road distance dressed up as a real one is
 * worse than asking someone to type it.
 */

export interface DeliveryZone {
  id: string
  name: string
  radiusFrom: number
  radiusTo: number
  flatFee: number
  perMileFee: number
  minimumFee: number
  isActive: boolean
}

export interface MileageRate {
  id: string
  locationId: string | null
  trailerCategoryId: string | null
  ratePerMile: number
  minimumCharge: number
  effectiveFrom: string
  effectiveTo: string | null
  isActive: boolean
}

export interface DeliveryQuote {
  /** null when the customer is collecting the trailer themselves. */
  zoneId: string | null
  zoneName: string | null
  miles: number
  /** Miles actually charged — doubled when the return leg is billable. */
  chargedMiles: number
  roundTrip: boolean
  flatFee: number
  perMileFee: number
  mileageAmount: number
  /** Raised to the zone minimum when the computed amount falls below it. */
  minimumApplied: boolean
  total: number
  description: string
}

/** Picks the zone whose radius band contains the distance. */
export function findDeliveryZone(
  zones: DeliveryZone[],
  miles: number
): DeliveryZone | null {
  const candidates = zones
    .filter((zone) => zone.isActive)
    .filter((zone) => miles >= zone.radiusFrom && miles <= zone.radiusTo)
    // Narrowest matching band wins, so overlapping configuration resolves
    // predictably rather than depending on row order.
    .sort((a, b) => a.radiusTo - a.radiusFrom - (b.radiusTo - b.radiusFrom))

  return candidates[0] ?? null
}

/**
 * Most specific applicable mileage rate: trailer category beats location, which
 * beats the global default. Rates outside their effective window are ignored.
 */
export function findMileageRate(
  rates: MileageRate[],
  ctx: { locationId: string; trailerCategoryId: string | null; onDate: string }
): MileageRate | null {
  const applicable = rates.filter((rate) => {
    if (!rate.isActive) return false
    if (rate.effectiveFrom > ctx.onDate) return false
    if (rate.effectiveTo && rate.effectiveTo < ctx.onDate) return false
    if (rate.locationId && rate.locationId !== ctx.locationId) return false
    if (
      rate.trailerCategoryId &&
      rate.trailerCategoryId !== ctx.trailerCategoryId
    ) {
      return false
    }
    return true
  })

  const specificity = (rate: MileageRate) =>
    (rate.trailerCategoryId ? 2 : 0) + (rate.locationId ? 1 : 0)

  return (
    applicable.sort((a, b) => specificity(b) - specificity(a))[0] ?? null
  )
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Pickup: nothing to charge unless configuration says otherwise. */
export function pickupQuote(): DeliveryQuote {
  return {
    zoneId: null,
    zoneName: null,
    miles: 0,
    chargedMiles: 0,
    roundTrip: false,
    flatFee: 0,
    perMileFee: 0,
    mileageAmount: 0,
    minimumApplied: false,
    total: 0,
    description: "Customer pickup — no delivery charge",
  }
}

/**
 * Delivery charge for a distance.
 *
 * A zone contributes its flat fee plus a per-mile amount; the zone's own
 * per-mile rate takes precedence over the general mileage table, since it is the
 * more specific configuration. The result is floored at the zone minimum.
 */
export function calculateDeliveryQuote(input: {
  miles: number
  zone: DeliveryZone | null
  mileageRate: MileageRate | null
  roundTrip: boolean
}): DeliveryQuote {
  const miles = Math.max(0, input.miles)
  const roundTrip = input.roundTrip
  const chargedMiles = round2(roundTrip ? miles * 2 : miles)

  const perMileFee =
    input.zone && input.zone.perMileFee > 0
      ? input.zone.perMileFee
      : (input.mileageRate?.ratePerMile ?? 0)

  const flatFee = input.zone?.flatFee ?? 0
  const mileageAmount = round2(chargedMiles * perMileFee)

  const gross = round2(flatFee + mileageAmount)
  const minimum = Math.max(
    input.zone?.minimumFee ?? 0,
    input.mileageRate?.minimumCharge ?? 0
  )

  const minimumApplied = gross < minimum
  const total = round2(minimumApplied ? minimum : gross)

  const parts: string[] = []
  if (input.zone) parts.push(input.zone.name)
  if (flatFee > 0) parts.push(`flat ${flatFee.toFixed(2)}`)
  if (perMileFee > 0 && chargedMiles > 0) {
    parts.push(
      `${chargedMiles} mi${roundTrip ? " round trip" : ""} at ${perMileFee.toFixed(2)}/mi`
    )
  }
  if (minimumApplied) parts.push(`minimum ${minimum.toFixed(2)} applied`)

  return {
    zoneId: input.zone?.id ?? null,
    zoneName: input.zone?.name ?? null,
    miles,
    chargedMiles,
    roundTrip,
    flatFee,
    perMileFee,
    mileageAmount,
    minimumApplied,
    total,
    description: parts.length > 0 ? parts.join(", ") : "Delivery",
  }
}
