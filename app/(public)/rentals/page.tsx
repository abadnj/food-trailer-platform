import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { SlidersHorizontal } from "lucide-react"

import {
  getActiveCategories,
  parseCatalogFilters,
  queryPublicTrailers,
} from "@/lib/db/catalog"
import {
  DEFAULT_PAGE_SIZE,
  parsePageParams,
  totalPages,
} from "@/lib/db/pagination"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { PaginationNav } from "@/components/shared/pagination-nav"
import { TrailerCard } from "@/components/trailers/trailer-card"
import { TrailerGridSkeleton } from "@/components/trailers/trailer-grid-skeleton"
import { TrailerFilters, TrailerSort } from "@/components/trailers/trailer-filters"

export const metadata: Metadata = {
  title: "Food Trailer Rentals",
  description:
    "Browse our fleet of fully equipped food trailer rentals — daily, weekly and monthly rates with delivery available.",
  alternates: { canonical: "/rentals" },
  openGraph: {
    title: "Food Trailer Rentals",
    description:
      "Fully equipped mobile kitchens available daily, weekly and monthly.",
    url: "/rentals",
  },
}

type SearchParams = Record<string, string | string[] | undefined>

export default async function RentalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams

  return (
    <>
      <PageHeader
        eyebrow="Rentals"
        title="Food trailer rentals"
        description="Inspection-ready mobile kitchens. Pick your dates, pick your rig."
      />
      <Suspense fallback={<CatalogLoading />}>
        <RentalsCatalog params={params} />
      </Suspense>
    </>
  )
}

function CatalogLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <TrailerGridSkeleton />
    </div>
  )
}

async function RentalsCatalog({ params }: { params: SearchParams }) {
  const filters = parseCatalogFilters(params)
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)

  const [{ trailers, count }, categories] = await Promise.all([
    queryPublicTrailers("rental", filters, page),
    getActiveCategories(),
  ])

  const pageCount = totalPages(count, page.pageSize)

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <h2 className="mb-4 font-semibold">Filters</h2>
          <Suspense>
            <TrailerFilters categories={categories} mode="rental" />
          </Suspense>
        </aside>

        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {count} {count === 1 ? "trailer" : "trailers"} available
            </p>
            <div className="flex items-center gap-2">
              <Sheet>
                <SheetTrigger asChild className="lg:hidden">
                  <Button variant="outline" size="sm">
                    <SlidersHorizontal className="mr-1 size-4" aria-hidden />
                    Filters
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-80 overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle>Filters</SheetTitle>
                  </SheetHeader>
                  <div className="px-4 pb-8">
                    <Suspense>
                      <TrailerFilters categories={categories} mode="rental" />
                    </Suspense>
                  </div>
                </SheetContent>
              </Sheet>
              <Suspense>
                <TrailerSort />
              </Suspense>
            </div>
          </div>

          {trailers.length > 0 ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {trailers.map((trailer) => (
                  <TrailerCard key={trailer.id} trailer={trailer} mode="rental" />
                ))}
              </div>
              <PaginationNav
                page={page.page}
                pageCount={pageCount}
                searchParams={params}
                basePath="/rentals"
              />
            </>
          ) : (
            <EmptyState
              title="No trailers match these filters."
              description="Try widening your dates, price range or category — or tell us what you need and we'll find something."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button variant="outline" asChild>
                    <Link href="/rentals">Clear filters</Link>
                  </Button>
                  <Button asChild>
                    <Link href="/quote">Request a quote</Link>
                  </Button>
                </div>
              }
            />
          )}
        </div>
      </div>
    </div>
  )
}
