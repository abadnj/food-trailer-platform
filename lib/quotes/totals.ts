/**
 * Quote total arithmetic.
 *
 * Pure so it can be unit tested, and the single definition of how a quote's
 * money adds up. Totals are always derived from the stored line items — a
 * submitted total is never trusted, because the browser can send anything.
 */

export interface QuoteLineItem {
  item_type: string
  quantity: number
  unit_price: number
  /** Per-line reduction, already applied inside the line's own total. */
  discount: number
  tax: number
}

export interface QuoteTotals {
  subtotal: number
  discountTotal: number
  taxTotal: number
  feesTotal: number
  total: number
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Line total: quantity × unit price, less that line's discount. Never negative. */
export function lineTotal(item: QuoteLineItem): number {
  return round2(Math.max(0, item.quantity * item.unit_price - item.discount))
}

/** Lines that represent charges on top of the rental or sale. */
const FEE_ITEM_TYPES = new Set(["fee", "delivery", "equipment"])

/**
 * Recalculates a quote's money from its line items.
 *
 * Three kinds of line are treated differently:
 *  - `discount` lines hold a positive amount that reduces what's payable
 *  - fee-style lines roll into `feesTotal` so the quote can present
 *    "rental + fees" the way customers read it
 *  - everything else is rental/sale value and rolls into `subtotal`
 *
 * The deposit is a refundable hold rather than a charge, so it is added to the
 * payable total but excluded from the taxable base.
 */
export function calculateQuoteTotals(
  items: QuoteLineItem[],
  depositAmount = 0
): QuoteTotals {
  let subtotal = 0
  let feesTotal = 0
  let discountLines = 0
  let perLineDiscounts = 0
  let taxTotal = 0

  for (const item of items) {
    const total = lineTotal(item)

    if (item.item_type === "discount") {
      discountLines = round2(discountLines + total)
    } else if (FEE_ITEM_TYPES.has(item.item_type)) {
      feesTotal = round2(feesTotal + total)
    } else {
      subtotal = round2(subtotal + total)
    }

    perLineDiscounts = round2(perLineDiscounts + item.discount)
    taxTotal = round2(taxTotal + item.tax)
  }

  // Per-line discounts are already reflected in each line's total, so they are
  // reported for transparency but not subtracted a second time here.
  const charged = round2(Math.max(0, subtotal + feesTotal - discountLines))

  return {
    subtotal,
    discountTotal: round2(perLineDiscounts + discountLines),
    taxTotal,
    feesTotal,
    total: round2(charged + taxTotal + depositAmount),
  }
}
