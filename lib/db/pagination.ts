export const DEFAULT_PAGE_SIZE = 20

export interface PageParams {
  page: number
  pageSize: number
}

/** Parses ?page= style search params into a safe page/pageSize pair. */
export function parsePageParams(
  searchParams: Record<string, string | string[] | undefined>,
  pageSize: number = DEFAULT_PAGE_SIZE
): PageParams {
  const raw = Number(
    Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page
  )
  const page = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1
  return { page, pageSize }
}

/** Supabase .range() bounds for a page. */
export function pageRange({ page, pageSize }: PageParams): [number, number] {
  const from = (page - 1) * pageSize
  return [from, from + pageSize - 1]
}

export function totalPages(count: number | null, pageSize: number): number {
  return Math.max(1, Math.ceil((count ?? 0) / pageSize))
}

export function firstParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}

/**
 * Narrows a URL search param to a known enum value, dropping anything else.
 * Keeps hand-typed query strings from reaching the database as invalid enums.
 */
export function enumParam<T extends string>(
  value: string | string[] | undefined,
  allowed: readonly T[]
): T | undefined {
  const raw = firstParam(value)
  return raw && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : undefined
}
