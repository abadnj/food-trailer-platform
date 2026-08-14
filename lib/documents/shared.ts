import { z } from "zod"

/**
 * Document constants and pure helpers.
 *
 * Kept out of the server-action module because a "use server" file may only
 * export async functions — a constant or a sync helper there is a build error,
 * not just a style problem. These are safe to import from either side.
 */

export const DOCUMENT_BUCKET = "customer-documents"

/** Mirrors the bucket's allow-list, so UI and server cannot drift apart. */
export const ALLOWED_DOCUMENT_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
] as const

/** Mirrors the bucket's file_size_limit. */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
export const MAX_DOCUMENT_MB = MAX_DOCUMENT_BYTES / (1024 * 1024)

export const EXTENSION_FOR_MIME: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/heic": ["heic"],
  "application/pdf": ["pdf"],
}

export const documentTypeEnum = z.enum([
  "drivers_license_front",
  "drivers_license_back",
  "insurance",
  "business_license",
  "identification",
  "additional_driver_license",
  "other",
])

export type DocumentType = z.infer<typeof documentTypeEnum>

export interface DocumentActionState {
  error?: string
  success?: string
}

export function labelForType(type: string): string {
  switch (type) {
    case "drivers_license_front":
      return "Driver's licence (front)"
    case "drivers_license_back":
      return "Driver's licence (back)"
    case "insurance":
      return "Insurance certificate"
    case "business_license":
      return "Business licence"
    case "identification":
      return "Identification"
    case "additional_driver_license":
      return "Additional driver's licence"
    default:
      return "Document"
  }
}
