import { Check } from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

export interface TrailerFeatureItem {
  id: string
  name: string
  value?: string | null
}

/**
 * Renders a trailer's assigned features. `variant="compact"` produces the
 * badge row used on cards, where only the headline capabilities matter;
 * `variant="list"` is the full checked list on detail pages.
 */
export function FeatureList({
  features,
  variant = "list",
  limit,
  className,
}: {
  features: TrailerFeatureItem[]
  variant?: "list" | "compact"
  limit?: number
  className?: string
}) {
  if (features.length === 0) return null

  const shown = limit ? features.slice(0, limit) : features
  const remaining = features.length - shown.length

  if (variant === "compact") {
    return (
      <ul className={cn("flex flex-wrap gap-1.5", className)}>
        {shown.map((feature) => (
          <li key={feature.id}>
            <Badge variant="secondary" className="font-normal">
              {feature.name}
            </Badge>
          </li>
        ))}
        {remaining > 0 && (
          <li>
            <Badge variant="outline" className="font-normal">
              +{remaining} more
            </Badge>
          </li>
        )}
      </ul>
    )
  }

  return (
    <ul className={cn("grid gap-2 sm:grid-cols-2", className)}>
      {shown.map((feature) => (
        <li key={feature.id} className="flex items-start gap-2 text-sm">
          <Check className="mt-0.5 size-4 shrink-0 text-orange-600" aria-hidden />
          <span>
            {feature.name}
            {feature.value && (
              <span className="text-muted-foreground"> — {feature.value}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
