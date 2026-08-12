import Link from "next/link"

import { formatCurrency } from "@/lib/utils/format"
import { trailerImageUrl } from "@/lib/utils/images"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { TrailerImage } from "@/components/trailers/trailer-image"
import type { TrailerWithRelations } from "@/types/domain"

export function TrailerCard({
  trailer,
  mode = "rental",
}: {
  trailer: TrailerWithRelations
  mode?: "rental" | "sale"
}) {
  const photos = [...(trailer.trailer_photos ?? [])]
    .filter((p) => p.website_visible)
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
  const primary = photos[0]
  const href = mode === "sale" ? `/sales/${trailer.slug}` : `/rentals/${trailer.slug}`

  return (
    <Card className="group overflow-hidden py-0 transition-shadow hover:shadow-lg">
      <Link href={href} className="flex h-full flex-col">
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <TrailerImage
            src={trailerImageUrl(primary?.storage_path)}
            alt={primary?.alt_text ?? trailer.name}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute left-3 top-3 flex gap-2">
            {trailer.featured && <Badge>Featured</Badge>}
            {trailer.trailer_categories && (
              <Badge variant="secondary">{trailer.trailer_categories.name}</Badge>
            )}
          </div>
        </div>
        <CardContent className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="font-semibold leading-snug">{trailer.name}</h3>
          {trailer.short_description && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {trailer.short_description}
            </p>
          )}
          <div className="mt-auto flex items-baseline justify-between pt-2">
            {mode === "sale" ? (
              <p className="text-lg font-bold">
                {formatCurrency(trailer.sale_price)}
              </p>
            ) : (
              <p className="text-lg font-bold">
                {formatCurrency(trailer.daily_rate)}
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / day
                </span>
              </p>
            )}
            {trailer.length && (
              <p className="text-sm text-muted-foreground">
                {Number(trailer.length)} ft
              </p>
            )}
          </div>
        </CardContent>
      </Link>
    </Card>
  )
}
