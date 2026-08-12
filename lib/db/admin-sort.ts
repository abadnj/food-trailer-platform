import { firstParam } from "@/lib/db/pagination"

export interface SortSpec {
  column: string
  ascending: boolean
}

/**
 * Resolves a `sort` search param against an allow-list of orderings.
 *
 * The allow-list matters: the value reaches an `order()` call, so an arbitrary
 * string must never pass through. Unknown values silently fall back to the
 * page's default rather than erroring.
 */
export function resolveSort<T extends string>(
  searchParams: Record<string, string | string[] | undefined>,
  allowed: Record<T, SortSpec>,
  fallback: T
): { key: T; spec: SortSpec } {
  const raw = firstParam(searchParams.sort)
  const key = raw && raw in allowed ? (raw as T) : fallback
  return { key, spec: allowed[key] }
}

export const CUSTOMER_SORTS = {
  newest: { column: "created_at", ascending: false },
  oldest: { column: "created_at", ascending: true },
  name: { column: "last_name", ascending: true },
  company: { column: "company_name", ascending: true },
  status: { column: "status", ascending: true },
} as const

export const LEAD_SORTS = {
  newest: { column: "created_at", ascending: false },
  oldest: { column: "created_at", ascending: true },
  name: { column: "last_name", ascending: true },
  status: { column: "status", ascending: true },
  type: { column: "lead_type", ascending: true },
} as const

export const QUOTE_SORTS = {
  newest: { column: "created_at", ascending: false },
  oldest: { column: "created_at", ascending: true },
  number: { column: "quote_number", ascending: true },
  value_desc: { column: "total", ascending: false },
  value_asc: { column: "total", ascending: true },
  status: { column: "status", ascending: true },
} as const

export const TRAILER_SORTS = {
  unit: { column: "unit_number", ascending: true },
  name: { column: "name", ascending: true },
  newest: { column: "created_at", ascending: false },
  status: { column: "status", ascending: true },
  rate_desc: { column: "daily_rate", ascending: false },
  rate_asc: { column: "daily_rate", ascending: true },
} as const
