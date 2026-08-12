/**
 * Normalization helpers mirroring the database functions
 * public.normalize_email and public.normalize_phone. Keep both in sync —
 * the database versions are the source of truth for stored generated columns.
 */

export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) return null
  const normalized = email.trim().toLowerCase()
  return normalized.length > 0 ? normalized : null
}

export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null
  const digits = phone.replace(/[^0-9]/g, "")
  return digits.length > 0 ? digits : null
}
