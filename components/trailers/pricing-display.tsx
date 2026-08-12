import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"

export interface RentalRates {
  daily_rate: number | null
  weekly_rate: number | null
  monthly_rate: number | null
  security_deposit?: number | null
  cleaning_fee?: number | null
  minimum_rental_days?: number | null
}

/**
 * Rental rate display. `variant="card"` is the condensed daily/weekly/monthly
 * row on listing cards; `variant="detail"` is the full rate table including
 * deposit, cleaning fee and minimum duration.
 *
 * These are published list rates. Any quoted figure comes from the server-side
 * pricing engine, which also applies seasonal and duration rules.
 */
export function PricingDisplay({
  rates,
  variant = "card",
  className,
}: {
  rates: RentalRates
  variant?: "card" | "detail"
  className?: string
}) {
  const hasAnyRate =
    rates.daily_rate != null ||
    rates.weekly_rate != null ||
    rates.monthly_rate != null

  if (!hasAnyRate) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        Contact us for rates
      </p>
    )
  }

  if (variant === "card") {
    return (
      <div className={className}>
        <p className="text-lg font-bold leading-none">
          {formatCurrency(rates.daily_rate)}
          <span className="text-sm font-normal text-muted-foreground"> / day</span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {[
            rates.weekly_rate != null &&
              `${formatCurrency(rates.weekly_rate)} / week`,
            rates.monthly_rate != null &&
              `${formatCurrency(rates.monthly_rate)} / month`,
          ]
            .filter(Boolean)
            .join(" · ") || "Weekly and monthly rates on request"}
        </p>
      </div>
    )
  }

  const rows: { label: string; value: string }[] = []
  if (rates.daily_rate != null) {
    rows.push({ label: "Daily rate", value: formatCurrency(rates.daily_rate) })
  }
  if (rates.weekly_rate != null) {
    rows.push({ label: "Weekly rate", value: formatCurrency(rates.weekly_rate) })
  }
  if (rates.monthly_rate != null) {
    rows.push({ label: "Monthly rate", value: formatCurrency(rates.monthly_rate) })
  }
  if (rates.security_deposit != null) {
    rows.push({
      label: "Security deposit (refundable)",
      value: formatCurrency(rates.security_deposit),
    })
  }
  if (rates.cleaning_fee != null) {
    rows.push({ label: "Cleaning fee", value: formatCurrency(rates.cleaning_fee) })
  }
  if (rates.minimum_rental_days != null) {
    rows.push({
      label: "Minimum rental",
      value: `${rates.minimum_rental_days} ${rates.minimum_rental_days === 1 ? "day" : "days"}`,
    })
  }

  return (
    <dl className={cn("space-y-1.5 text-sm", className)}>
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className="font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
