import "server-only"

import { createClient } from "@/lib/supabase/server"
import { customerDisplayName } from "@/lib/utils/format"
import { normalizeEmail, normalizePhone } from "@/lib/utils/normalize"

export interface DuplicateMatch {
  id: string
  name: string
  email: string | null
  phone: string | null
  status: string
  /** Which normalized field matched, so the admin can judge the strength. */
  matchedOn: ("email" | "phone")[]
}

/**
 * Finds existing customers that look like the one being created.
 *
 * Matching is on the generated normalized_email / normalized_phone columns, so
 * "Maria.Gonzalez@Example.COM" and "(713) 555-0111" match the stored records
 * regardless of how they were typed. An email match is strong; a phone-only
 * match is weaker (shared business lines) which is why the matched fields are
 * returned rather than just a boolean.
 */
export async function findDuplicateCustomers(input: {
  email?: string | null
  phone?: string | null
  excludeId?: string
}): Promise<DuplicateMatch[]> {
  const email = normalizeEmail(input.email)
  const phone = normalizePhone(input.phone)

  if (!email && !phone) return []

  const supabase = await createClient()

  let query = supabase
    .from("customers")
    .select("id, first_name, last_name, company_name, email, phone, status, normalized_email, normalized_phone")
    .is("deleted_at", null)
    .limit(10)

  // One round trip covering either field.
  const clauses: string[] = []
  if (email) clauses.push(`normalized_email.eq.${email}`)
  if (phone) clauses.push(`normalized_phone.eq.${phone}`)
  query = query.or(clauses.join(","))

  if (input.excludeId) query = query.neq("id", input.excludeId)

  const { data, error } = await query

  if (error) {
    console.error("Duplicate customer lookup failed:", error.message)
    return []
  }

  return (data ?? []).map((row) => {
    const matchedOn: ("email" | "phone")[] = []
    if (email && row.normalized_email === email) matchedOn.push("email")
    if (phone && row.normalized_phone === phone) matchedOn.push("phone")

    return {
      id: row.id,
      name: customerDisplayName(row),
      email: row.email,
      phone: row.phone,
      status: row.status,
      matchedOn,
    }
  })
}

export function describeMatch(match: DuplicateMatch): string {
  if (match.matchedOn.length === 2) return "same email and phone"
  if (match.matchedOn[0] === "email") return "same email address"
  if (match.matchedOn[0] === "phone") return "same phone number"
  return "similar details"
}
