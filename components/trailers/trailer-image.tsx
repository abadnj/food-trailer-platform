"use client"

import * as React from "react"

import { TRAILER_PLACEHOLDER } from "@/lib/utils/images"

/**
 * Plain <img> with graceful fallback to the placeholder when the storage
 * object is missing (e.g. seed data paths). Local Supabase storage URLs are
 * not compatible with next/image optimization out of the box.
 */
export function TrailerImage({
  src,
  alt,
  className,
}: {
  src: string
  alt: string
  className?: string
}) {
  const [failed, setFailed] = React.useState(false)

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={failed ? TRAILER_PLACEHOLDER : src}
      alt={alt}
      loading="lazy"
      className={className}
      onError={() => setFailed(true)}
    />
  )
}
