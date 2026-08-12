"use client"

import * as React from "react"
import Image from "next/image"

import { cn } from "@/lib/utils"
import { TRAILER_PLACEHOLDER } from "@/lib/utils/images"

/**
 * Trailer photo with responsive loading and a graceful fallback.
 *
 * Uses next/image so Supabase Storage photos are optimized and served at the
 * size each breakpoint actually needs (the bucket host is allow-listed in
 * next.config.ts). If an object is missing — a photo record whose file was
 * never uploaded — it falls back to the local placeholder rather than showing
 * a broken image.
 */
export function TrailerImage({
  src,
  alt,
  className,
  sizes = "100vw",
  priority = false,
}: {
  src: string
  alt: string
  className?: string
  /** Tells the browser how wide this image renders, so it picks the right file. */
  sizes?: string
  priority?: boolean
}) {
  const [failed, setFailed] = React.useState(false)
  const resolved = failed ? TRAILER_PLACEHOLDER : src

  return (
    <Image
      src={resolved}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
      onError={() => setFailed(true)}
      // The placeholder is a local SVG and needs no optimization pass.
      unoptimized={resolved === TRAILER_PLACEHOLDER}
    />
  )
}
