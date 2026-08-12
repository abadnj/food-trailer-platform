"use server"

import { getCurrentUser } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { customerDisplayName } from "@/lib/utils/format"
import { normalizePhone } from "@/lib/utils/normalize"

export interface SearchHit {
  id: string
  href: string
  title: string
  subtitle: string
}

export interface SearchGroup {
  entity: "Customers" | "Leads" | "Quotes" | "Trailers"
  hits: SearchHit[]
  /** True when more matches exist than the capped result set shows. */
  truncated: boolean
}

/** Hard cap per entity — the search box is a jump-to, not a report. */
const PER_ENTITY_LIMIT = 5

/** Escapes characters that would otherwise break a PostgREST `or` filter. */
function sanitize(term: string): string {
  return term.replace(/[%,()]/g, " ").trim()
}

/**
 * Global admin search across the four Phase 1 entities.
 *
 * Each entity is queried separately with its own `limit`, so no query can pull a
 * whole table to the client. Every query runs under the caller's session, so RLS
 * and the permission checks below both apply — a user without `customers.view`
 * gets no customer hits even if their name matches.
 */
export async function globalAdminSearch(rawTerm: string): Promise<SearchGroup[]> {
  const { user, permissions } = await getCurrentUser()

  if (!user || !permissions.has("admin.access")) return []

  const term = sanitize(rawTerm)
  if (term.length < 2) return []

  const supabase = await createClient()
  const digits = normalizePhone(term)
  const groups: SearchGroup[] = []

  if (permissions.has("customers.view")) {
    const clauses = [
      `first_name.ilike.%${term}%`,
      `last_name.ilike.%${term}%`,
      `company_name.ilike.%${term}%`,
      `email.ilike.%${term}%`,
    ]
    if (digits) clauses.push(`normalized_phone.like.%${digits}%`)

    const { data } = await supabase
      .from("customers")
      .select("id, first_name, last_name, company_name, email, phone, status")
      .is("deleted_at", null)
      .or(clauses.join(","))
      .limit(PER_ENTITY_LIMIT + 1)

    if (data && data.length > 0) {
      groups.push({
        entity: "Customers",
        hits: data.slice(0, PER_ENTITY_LIMIT).map((row) => ({
          id: row.id,
          href: `/admin/customers/${row.id}`,
          title: customerDisplayName(row),
          subtitle:
            [row.email, row.phone].filter(Boolean).join(" · ") || row.status,
        })),
        truncated: data.length > PER_ENTITY_LIMIT,
      })
    }
  }

  if (permissions.has("leads.view")) {
    const clauses = [
      `first_name.ilike.%${term}%`,
      `last_name.ilike.%${term}%`,
      `company_name.ilike.%${term}%`,
      `email.ilike.%${term}%`,
    ]
    if (digits) clauses.push(`normalized_phone.like.%${digits}%`)

    const { data } = await supabase
      .from("leads")
      .select("id, first_name, last_name, company_name, email, phone, status, lead_type")
      .or(clauses.join(","))
      .limit(PER_ENTITY_LIMIT + 1)

    if (data && data.length > 0) {
      groups.push({
        entity: "Leads",
        hits: data.slice(0, PER_ENTITY_LIMIT).map((row) => ({
          id: row.id,
          href: `/admin/leads/${row.id}`,
          title: customerDisplayName(row),
          subtitle:
            [row.email, row.phone].filter(Boolean).join(" · ") || row.status,
        })),
        truncated: data.length > PER_ENTITY_LIMIT,
      })
    }
  }

  if (permissions.has("quotes.view")) {
    const { data } = await supabase
      .from("quotes")
      .select(
        "id, quote_number, status, total, customers(first_name, last_name, company_name), leads(first_name, last_name, company_name)"
      )
      .ilike("quote_number", `%${term}%`)
      .limit(PER_ENTITY_LIMIT + 1)

    if (data && data.length > 0) {
      groups.push({
        entity: "Quotes",
        hits: data.slice(0, PER_ENTITY_LIMIT).map((row) => {
          const party = row.customers ?? row.leads
          return {
            id: row.id,
            href: `/admin/quotes/${row.id}`,
            title: row.quote_number,
            subtitle: party ? customerDisplayName(party) : row.status,
          }
        }),
        truncated: data.length > PER_ENTITY_LIMIT,
      })
    }
  }

  if (permissions.has("trailers.view")) {
    const { data } = await supabase
      .from("trailers")
      .select("id, name, unit_number, vin, manufacturer, model, status")
      .is("deleted_at", null)
      .or(
        [
          `name.ilike.%${term}%`,
          `unit_number.ilike.%${term}%`,
          `vin.ilike.%${term}%`,
          `manufacturer.ilike.%${term}%`,
          `model.ilike.%${term}%`,
        ].join(",")
      )
      .limit(PER_ENTITY_LIMIT + 1)

    if (data && data.length > 0) {
      groups.push({
        entity: "Trailers",
        hits: data.slice(0, PER_ENTITY_LIMIT).map((row) => ({
          id: row.id,
          href: `/admin/trailers/${row.id}`,
          title: `${row.unit_number} — ${row.name}`,
          subtitle:
            [row.manufacturer, row.model].filter(Boolean).join(" ") || row.status,
        })),
        truncated: data.length > PER_ENTITY_LIMIT,
      })
    }
  }

  return groups
}
