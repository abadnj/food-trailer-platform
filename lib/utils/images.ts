/**
 * Public URL for an image in the trailer-images storage bucket.
 * Seed data references placeholder paths that may not exist in storage —
 * components fall back to /trailer-placeholder.svg via onError or when the
 * path is missing.
 */
export function trailerImageUrl(storagePath: string | null | undefined): string {
  if (!storagePath) return "/trailer-placeholder.svg"
  if (storagePath.startsWith("http")) return storagePath
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return "/trailer-placeholder.svg"
  return `${base}/storage/v1/object/public/trailer-images/${storagePath}`
}

export const TRAILER_PLACEHOLDER = "/trailer-placeholder.svg"
