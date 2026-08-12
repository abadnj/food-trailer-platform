import "server-only"

import { createClient } from "@/lib/supabase/server"
import { firstParam, pageRange, type PageParams } from "@/lib/db/pagination"
import type { TrailerWithRelations } from "@/types/domain"

/** Columns and relations every public trailer card needs. */
const CATALOG_SELECT =
  "*, trailer_categories(id, name, slug), trailer_photos(*), trailer_feature_assignments(value, trailer_features(id, name))"

export type CatalogSort =
  | "featured"
  | "price_asc"
  | "price_desc"
  | "size_asc"
  | "size_desc"
  | "newest"
  | "name"

const SORT_VALUES: readonly CatalogSort[] = [
  "featured",
  "price_asc",
  "price_desc",
  "size_asc",
  "size_desc",
  "newest",
  "name",
]

export interface CatalogFilters {
  categoryId?: string
  locationId?: string
  manufacturer?: string
  minPrice?: number
  maxPrice?: number
  minLength?: number
  featured?: boolean
  startDate?: string
  endDate?: string
  sort?: CatalogSort
}

export type PublicTrailerCard = TrailerWithRelations & {
  trailer_feature_assignments: {
    value: string | null
    trailer_features: { id: string; name: string } | null
  }[]
}

/** Parses catalog search params into typed filters. */
export function parseCatalogFilters(
  searchParams: Record<string, string | string[] | undefined>
): CatalogFilters {
  const num = (value: string | undefined) => {
    if (value === undefined || value === "") return undefined
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
  }

  const rawSort = firstParam(searchParams.sort)
  const sort = SORT_VALUES.includes(rawSort as CatalogSort)
    ? (rawSort as CatalogSort)
    : undefined

  return {
    categoryId: firstParam(searchParams.category),
    locationId: firstParam(searchParams.location),
    manufacturer: firstParam(searchParams.manufacturer),
    minPrice: num(firstParam(searchParams.min_price)),
    maxPrice: num(firstParam(searchParams.max_price)),
    minLength: num(firstParam(searchParams.min_length)),
    featured: firstParam(searchParams.featured) === "true",
    startDate: firstParam(searchParams.start),
    endDate: firstParam(searchParams.end),
    sort,
  }
}

/**
 * Public catalog query. Filtering, sorting and pagination all run in the
 * database; availability filtering runs server-side against active blocks.
 *
 * Availability is never cached — a stale answer here would advertise a trailer
 * that has since been booked.
 */
export async function queryPublicTrailers(
  mode: "rental" | "sale",
  filters: CatalogFilters,
  page: PageParams
): Promise<{ trailers: PublicTrailerCard[]; count: number; error: boolean }> {
  const supabase = await createClient()
  const priceColumn = mode === "rental" ? "daily_rate" : "sale_price"

  let query = supabase
    .from("trailers")
    .select(CATALOG_SELECT, { count: "exact" })
    .eq("website_visible", true)
    .is("deleted_at", null)

  query =
    mode === "rental"
      ? query.eq("rental_enabled", true)
      : query.eq("sale_enabled", true)

  if (filters.categoryId) query = query.eq("trailer_category_id", filters.categoryId)
  if (filters.locationId) query = query.eq("location_id", filters.locationId)
  if (filters.manufacturer) query = query.eq("manufacturer", filters.manufacturer)
  if (filters.minPrice !== undefined) query = query.gte(priceColumn, filters.minPrice)
  if (filters.maxPrice !== undefined) query = query.lte(priceColumn, filters.maxPrice)
  if (filters.minLength !== undefined) query = query.gte("length", filters.minLength)
  if (filters.featured) query = query.eq("featured", true)

  switch (filters.sort) {
    case "price_asc":
      query = query.order(priceColumn, { ascending: true, nullsFirst: false })
      break
    case "price_desc":
      query = query.order(priceColumn, { ascending: false, nullsFirst: false })
      break
    case "size_asc":
      query = query.order("length", { ascending: true, nullsFirst: false })
      break
    case "size_desc":
      query = query.order("length", { ascending: false, nullsFirst: false })
      break
    case "newest":
      query = query.order("created_at", { ascending: false })
      break
    case "name":
      query = query.order("name", { ascending: true })
      break
    default:
      query = query.order("featured", { ascending: false }).order("name")
  }

  const filteringByDates = Boolean(
    mode === "rental" && filters.startDate && filters.endDate
  )

  // When filtering by dates we need the full matching set before paginating,
  // because availability is evaluated per trailer.
  if (!filteringByDates) {
    const [from, to] = pageRange(page)
    query = query.range(from, to)
  }

  const { data, count, error } = await query

  if (error) {
    console.error("Catalog query failed:", error.message)
    return { trailers: [], count: 0, error: true }
  }

  let trailers = (data ?? []) as unknown as PublicTrailerCard[]

  if (filteringByDates) {
    const start = new Date(`${filters.startDate}T00:00:00`).toISOString()
    const end = new Date(`${filters.endDate}T23:59:59`).toISOString()

    const availability = await Promise.all(
      trailers.map(async (trailer) => {
        const { data: available } = await supabase.rpc("is_trailer_available", {
          p_trailer_id: trailer.id,
          p_requested_start: start,
          p_requested_end: end,
        })
        return available === true
      })
    )

    trailers = trailers.filter((_, index) => availability[index])
    const total = trailers.length
    const [from, to] = pageRange(page)
    return { trailers: trailers.slice(from, to + 1), count: total, error: false }
  }

  return { trailers, count: count ?? 0, error: false }
}

export async function getActiveCategories() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("trailer_categories")
    .select("id, name, slug")
    .eq("is_active", true)
    .order("sort_order")
  return data ?? []
}

export async function getActiveLocations() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("locations")
    .select("id, name, city, state")
    .eq("is_active", true)
    .order("name")
  return data ?? []
}

/**
 * Distinct manufacturers across the website-visible trailers for a channel, so
 * the sales filter only ever offers values that actually match something.
 */
export async function getCatalogManufacturers(
  mode: "rental" | "sale"
): Promise<string[]> {
  const supabase = await createClient()

  let query = supabase
    .from("trailers")
    .select("manufacturer")
    .eq("website_visible", true)
    .is("deleted_at", null)
    .not("manufacturer", "is", null)

  query =
    mode === "rental"
      ? query.eq("rental_enabled", true)
      : query.eq("sale_enabled", true)

  const { data } = await query
  const unique = new Set(
    (data ?? [])
      .map((row) => row.manufacturer)
      .filter((value): value is string => Boolean(value))
  )
  return [...unique].sort((a, b) => a.localeCompare(b))
}
