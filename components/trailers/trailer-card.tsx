import Link from "next/link"
import { CalendarCheck, Ruler } from "lucide-react"

import { formatCurrency } from "@/lib/utils/format"
import { trailerImageUrl } from "@/lib/utils/images"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { FeatureList, type TrailerFeatureItem } from "@/components/trailers/feature-list"
import { PricingDisplay } from "@/components/trailers/pricing-display"
import { TrailerImage } from "@/components/trailers/trailer-image"
import { AvailabilityIndicator } from "@/components/trailers/availability-indicator"
import type { TrailerWithRelations } from "@/types/domain"

/** Cards render at roughly a third of the container on desktop. */
const CARD_SIZES = "(min-width: 1280px) 25vw, (min-width: 640px) 45vw, 92vw"

export function TrailerCard({
  trailer,
  mode = "rental",
  priority = false,
}: {
  trailer: TrailerWithRelations & {
    trailer_feature_assignments?: {
      value: string | null
      trailer_features: { id: string; name: string } | null
    }[]
  }
  mode?: "rental" | "sale"
  priority?: boolean
}) {
  const photos = [...(trailer.trailer_photos ?? [])]
    .filter((p) => p.website_visible)
    .sort(
      (a, b) =>
        Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
    )
  const primary = photos[0]
  const detailHref =
    mode === "sale" ? `/sales/${trailer.slug}` : `/rentals/${trailer.slug}`

  const features: TrailerFeatureItem[] = (trailer.trailer_feature_assignments ?? [])
    .map((assignment) => assignment.trailer_features)
    .filter((feature): feature is { id: string; name: string } => Boolean(feature))
    .map((feature) => ({ id: feature.id, name: feature.name }))

  const dimensions = [trailer.length, trailer.width]
    .filter((value) => value != null)
    .map((value) => Number(value))

  return (
    <Card className="group flex flex-col overflow-hidden py-0 transition-shadow hover:shadow-lg">
      <Link
        href={detailHref}
        className="relative block aspect-[4/3] overflow-hidden bg-muted"
        tabIndex={-1}
        aria-hidden
      >
        <TrailerImage
          src={trailerImageUrl(primary?.storage_path)}
          alt={primary?.alt_text ?? trailer.name}
          sizes={CARD_SIZES}
          priority={priority}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {trailer.featured && <Badge>Featured</Badge>}
          {trailer.trailer_categories && (
            <Badge variant="secondary">{trailer.trailer_categories.name}</Badge>
          )}
        </div>
        {mode === "rental" && (
          <div className="absolute right-3 top-3">
            <AvailabilityIndicator status={trailer.status} />
          </div>
        )}
      </Link>

      <CardContent className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="font-semibold leading-snug">
            <Link href={detailHref} className="hover:underline">
              {trailer.name}
            </Link>
          </h3>
          {mode === "sale" ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {[trailer.model_year, trailer.manufacturer, trailer.model]
                .filter(Boolean)
                .join(" · ") || "Specifications on request"}
            </p>
          ) : (
            trailer.short_description && (
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                {trailer.short_description}
              </p>
            )
          )}
        </div>

        {dimensions.length > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Ruler className="size-3.5" aria-hidden />
            {dimensions.length === 2
              ? `${dimensions[0]} × ${dimensions[1]} ft`
              : `${dimensions[0]} ft`}
            {trailer.gvwr && ` · ${Number(trailer.gvwr).toLocaleString()} lb GVWR`}
          </p>
        )}

        {features.length > 0 && (
          <FeatureList features={features} variant="compact" limit={4} />
        )}

        <div className="mt-auto pt-1">
          {mode === "sale" ? (
            <p className="text-lg font-bold">
              {trailer.sale_price != null
                ? formatCurrency(trailer.sale_price)
                : "Price on request"}
            </p>
          ) : (
            <PricingDisplay rates={trailer} variant="card" />
          )}
        </div>
      </CardContent>

      <CardFooter className="flex flex-wrap gap-2 border-t p-4">
        <Button asChild size="sm" className="flex-1">
          <Link href={detailHref}>
            {mode === "sale" ? "View Details" : "View Trailer"}
          </Link>
        </Button>
        {mode === "rental" ? (
          <>
            <Button asChild size="sm" variant="outline" className="flex-1">
              <Link href={`${detailHref}#availability`}>
                <CalendarCheck className="mr-1 size-3.5" aria-hidden />
                Check Availability
              </Link>
            </Button>
            <Button asChild size="sm" variant="ghost" className="w-full">
              <Link href={`/quote?type=rental&trailer=${trailer.id}`}>
                Request Quote
              </Link>
            </Button>
          </>
        ) : (
          <Button asChild size="sm" variant="outline" className="flex-1">
            <Link href={`/quote?type=sale&trailer=${trailer.id}`}>
              Request Purchase Quote
            </Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
