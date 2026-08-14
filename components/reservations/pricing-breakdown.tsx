import { formatCurrency } from "@/lib/utils/format"

/**
 * Renders the stored pricing breakdown.
 *
 * Reads the figures the server already computed and saved — it never adds
 * anything up itself. If this component did its own arithmetic, the page could
 * disagree with what the customer will actually be charged.
 *
 * The refundable deposit is separated from rental charges, because presenting
 * them as one number misrepresents what the customer is spending.
 */

export interface BreakdownItem {
  item_type: string
  description: string
  quantity?: number
  unit_price?: number
  total: number
}

export function PricingBreakdown({
  items,
  subtotal,
  discountsTotal,
  feesTotal,
  taxesTotal,
  depositAmount,
  total,
  currency = "USD",
  note,
}: {
  items?: BreakdownItem[] | null
  subtotal: number
  discountsTotal?: number
  feesTotal: number
  taxesTotal?: number
  depositAmount: number
  total: number
  currency?: string
  note?: string
}) {
  const lineItems = (items ?? []).filter((item) => item.item_type !== "tax")
  const rentalCharges = total - depositAmount

  return (
    <div className="rounded-lg border bg-background">
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Price breakdown</h3>
      </div>

      <dl className="divide-y text-sm">
        {lineItems.length > 0 ? (
          lineItems.map((item, index) => (
            <div
              key={`${item.item_type}-${index}`}
              className="flex items-start justify-between gap-4 px-4 py-2.5"
            >
              <div className="min-w-0">
                <dt className="font-medium">{item.description}</dt>
                {item.quantity && item.quantity > 1 && item.unit_price ? (
                  <p className="text-xs text-muted-foreground">
                    {item.quantity} × {formatCurrency(item.unit_price)}
                  </p>
                ) : null}
              </div>
              <dd
                className={
                  item.total < 0 ? "shrink-0 text-emerald-600" : "shrink-0"
                }
              >
                {formatCurrency(item.total)}
              </dd>
            </div>
          ))
        ) : (
          // No stored line items (an older reservation, or one priced before the
          // breakdown existed): fall back to the summary figures rather than
          // showing an empty table.
          <>
            <div className="flex justify-between gap-4 px-4 py-2.5">
              <dt>Rental subtotal</dt>
              <dd>{formatCurrency(subtotal)}</dd>
            </div>
            {feesTotal > 0 && (
              <div className="flex justify-between gap-4 px-4 py-2.5">
                <dt>Fees and delivery</dt>
                <dd>{formatCurrency(feesTotal)}</dd>
              </div>
            )}
          </>
        )}

        {typeof discountsTotal === "number" && discountsTotal > 0 && (
          <div className="flex justify-between gap-4 px-4 py-2.5">
            <dt>Discounts</dt>
            <dd className="text-emerald-600">
              −{formatCurrency(discountsTotal)}
            </dd>
          </div>
        )}

        {typeof taxesTotal === "number" && taxesTotal > 0 && (
          <div className="flex justify-between gap-4 px-4 py-2.5">
            <dt>Tax</dt>
            <dd>{formatCurrency(taxesTotal)}</dd>
          </div>
        )}

        <div className="flex justify-between gap-4 px-4 py-2.5 font-medium">
          <dt>Rental charges</dt>
          <dd>{formatCurrency(rentalCharges)}</dd>
        </div>

        {depositAmount > 0 && (
          <div className="flex items-start justify-between gap-4 bg-muted/40 px-4 py-2.5">
            <div>
              <dt className="font-medium">Security deposit</dt>
              <p className="text-xs text-muted-foreground">
                Refundable — held, not a rental charge
              </p>
            </div>
            <dd className="shrink-0">{formatCurrency(depositAmount)}</dd>
          </div>
        )}

        <div className="flex justify-between gap-4 px-4 py-3 text-base font-semibold">
          <dt>Total due</dt>
          <dd>{formatCurrency(total)}</dd>
        </div>
      </dl>

      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        {note ??
          `All amounts in ${currency}, calculated by us and not editable from this page.`}
      </p>
    </div>
  )
}
