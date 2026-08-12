"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { trailerImageUrl } from "@/lib/utils/images"
import { TrailerImage } from "@/components/trailers/trailer-image"
import type { TrailerPhoto } from "@/types/domain"

export function TrailerGallery({
  photos,
  trailerName,
}: {
  photos: TrailerPhoto[]
  trailerName: string
}) {
  const ordered = React.useMemo(
    () =>
      [...photos]
        .filter((p) => p.website_visible)
        .sort(
          (a, b) =>
            Number(b.is_primary) - Number(a.is_primary) ||
            a.sort_order - b.sort_order
        ),
    [photos]
  )

  const [activeIndex, setActiveIndex] = React.useState(0)
  const active = ordered[activeIndex]

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted">
        <TrailerImage
          src={trailerImageUrl(active?.storage_path)}
          alt={active?.alt_text ?? `${trailerName} photo`}
          sizes="(min-width: 1024px) 60vw, 92vw"
          priority
        />
      </div>
      {active?.caption && (
        <p className="text-sm text-muted-foreground">{active.caption}</p>
      )}
      {ordered.length > 1 && (
        <ul className="grid grid-cols-4 gap-3 sm:grid-cols-5">
          {ordered.map((photo, index) => (
            <li key={photo.id}>
              <button
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`View photo ${index + 1} of ${ordered.length}`}
                aria-current={index === activeIndex}
                className={cn(
                  "relative aspect-square w-full overflow-hidden rounded-md border-2 transition",
                  index === activeIndex
                    ? "border-orange-600"
                    : "border-transparent hover:border-muted-foreground/40"
                )}
              >
                <TrailerImage
                  src={trailerImageUrl(photo.storage_path)}
                  alt={photo.alt_text ?? `${trailerName} thumbnail ${index + 1}`}
                  sizes="120px"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
