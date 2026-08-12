import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

/**
 * Customer-facing availability hint for a trailer card.
 *
 * Internal operational statuses are deliberately collapsed: a visitor should
 * never learn that a unit is in maintenance, inspection or transport, only
 * whether it is ready now or needs a date check. The authoritative answer for
 * a specific date range always comes from the availability service on the
 * detail page.
 */
export function AvailabilityIndicator({
  status,
  className,
}: {
  status: string | null | undefined
  className?: string
}) {
  const readyNow = status === "available"

  return (
    <Badge
      variant="outline"
      className={cn(
        "border-transparent font-medium backdrop-blur",
        readyNow
          ? "bg-emerald-600/90 text-white"
          : "bg-stone-900/80 text-stone-100",
        className
      )}
    >
      {readyNow ? "Available now" : "Check dates"}
    </Badge>
  )
}
