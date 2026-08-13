import "server-only"

import { createClient } from "@/lib/supabase/server"
import { rentalWindowFromDates } from "@/lib/availability/rental-window"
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

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Parses catalog search params into typed filters. */
export function parseCatalogFilters(
  searchParams: Record<string, string | string[] | undefined>
): CatalogFilters {
  const num = (value: string | undefined) => {
    if (value === undefined || value === "") return undefined
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined
  }

  // These filter uuid columns. A stale or hand-edited link carrying anything
  // else would otherwise reach Postgres as a type error and surface to the
  // visitor as "results unavailable", so unusable values are simply ignored —
  // the same way an unparseable price is.
  const id = (value: string | undefined) =>
    value !== undefined && UUID_PATTERN.test(value) ? value : undefined

  const rawSort = firstParam(searchParams.sort)
  const sort = SORT_VALUES.includes(rawSort as CatalogSort)
    ? (rawSort as CatalogSort)
    : undefined

  return {
    categoryId: id(firstParam(searchParams.category)),
    locationId: id(firstParam(searchParams.location)),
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
 * The subset of the Supabase filter builder the catalogue scope needs. Stated
 * structurally so the same code can filter a row query and a count-only query,
 * each of which has a different result type.
 */
interface CatalogFilterable<Self> {
  eq(column: string, value: unknown): Self
  is(column: string, value: null): Self
  gte(column: string, value: number): Self
  lte(column: string, value: number): Self
}

/**
 * Applies the public visibility rules and the visitor's filters to a query.
 *
 * Shared by the catalogue query and its count fallback so the two can never
 * disagree about which trailers are in scope.
 */
function applyCatalogFilters<T extends CatalogFilterable<T>>(
  builder: T,
  mode: "rental" | "sale",
  filters: CatalogFilters,
  priceColumn: "daily_rate" | "sale_price"
): T {
  let query = builder.eq("website_visible", true).is("deleted_at", null)
  query = query.eq(mode === "rental" ? "rental_enabled" : "sale_enabled", true)

  if (filters.categoryId)
    query = query.eq("trailer_category_id", filters.categoryId)
  if (filters.locationId) query = query.eq("location_id", filters.locationId)
  if (filters.manufacturer)
    query = query.eq("manufacturer", filters.manufacturer)
  if (filters.minPrice !== undefined)
    query = query.gte(priceColumn, filters.minPrice)
  if (filters.maxPrice !== undefined)
    query = query.lte(priceColumn, filters.maxPrice)
  if (filters.minLength !== undefined)
    query = query.gte("length", filters.minLength)
  if (filters.featured) query = query.eq("featured", true)

  return query
}

/** Total trailers matching the same scope, without fetching any rows. */
async function countPublicTrailers(
  mode: "rental" | "sale",
  filters: CatalogFilters
): Promise<{ count: number }> {
  const supabase = await createClient()
  const priceColumn = mode === "rental" ? "daily_rate" : "sale_price"

  const { count } = await applyCatalogFilters(
    supabase.from("trailers").select("id", { count: "exact", head: true }),
    mode,
    filters,
    priceColumn
  )

  return { count: count ?? 0 }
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

  let query = applyCatalogFilters(
    supabase
      .from("trailers")
      .select(CATALOG_SELECT, { count: "exact" }),
    mode,
    filters,
    priceColumn
  )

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
    // PostgREST rejects a range that starts past the end of the result set.
    // That happens on an ordinary navigation — a bookmarked page number, or
    // narrowing the filters while on a later page — so it must read as an
    // empty page with the real total, not as a failure to load the fleet.
    if (error.code === "PGRST103") {
      const { count: total } = await countPublicTrailers(mode, filters)
      return { trailers: [], count: total, error: false }
    }

    console.error("Catalog query failed:", error.message)
    return { trailers: [], count: 0, error: true }
  }

  let trailers = (data ?? []) as unknown as PublicTrailerCard[]

  if (filteringByDates) {
    // Same UTC anchoring as the trailer detail page, so the list and the
    // detail check can never disagree about the same dates.
    const { start, end } = rentalWindowFromDates(
      filters.startDate!,
      filters.endDate!
    )

    // One round trip for the whole candidate set — the per-trailer version
    // scaled with fleet size on an anonymous endpoint.
    const { data: availableRows, error: availabilityError } = await supabase.rpc(
      "filter_available_trailers",
      {
        p_trailer_ids: trailers.map((trailer) => trailer.id),
        p_requested_start: start.toISOString(),
        p_requested_end: end.toISOString(),
      }
    )

    if (availabilityError) {
      console.error("Availability filter failed:", availabilityError.message)
      return { trailers: [], count: 0, error: true }
    }

    const availableIds = new Set((availableRows ?? []) as string[])
    trailers = trailers.filter((trailer) => availableIds.has(trailer.id))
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
