import Link from "next/link"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

/**
 * Server-rendered pagination that preserves existing search params.
 */
export function PaginationNav({
  page,
  pageCount,
  searchParams,
  basePath,
}: {
  page: number
  pageCount: number
  searchParams: Record<string, string | string[] | undefined>
  basePath: string
}) {
  if (pageCount <= 1) return null

  const buildHref = (targetPage: number) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page" || value === undefined) continue
      params.set(key, Array.isArray(value) ? value[0] : value)
    }
    if (targetPage > 1) params.set("page", String(targetPage))
    const query = params.toString()
    return query ? `${basePath}?${query}` : basePath
  }

  const pages: number[] = []
  const start = Math.max(1, page - 2)
  const end = Math.min(pageCount, start + 4)
  for (let i = start; i <= end; i++) pages.push(i)

  return (
    <nav
      className="flex items-center justify-center gap-1 pt-8"
      aria-label="Pagination"
    >
      {page > 1 && (
        <Link
          href={buildHref(page - 1)}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          rel="prev"
        >
          Previous
        </Link>
      )}
      {pages.map((p) => (
        <Link
          key={p}
          href={buildHref(p)}
          aria-current={p === page ? "page" : undefined}
          className={cn(
            buttonVariants({
              variant: p === page ? "default" : "outline",
              size: "sm",
            }),
            "min-w-9"
          )}
        >
          {p}
        </Link>
      ))}
      {page < pageCount && (
        <Link
          href={buildHref(page + 1)}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          rel="next"
        >
          Next
        </Link>
      )}
    </nav>
  )
}
