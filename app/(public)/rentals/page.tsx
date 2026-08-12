import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, SlidersHorizontal } from "lucide-react"

import {
  getActiveCategories,
  getActiveLocations,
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
import { QuoteCTA } from "@/components/shared/quote-cta"
import { TrailerCard } from "@/components/trailers/trailer-card"
import { TrailerGridSkeleton } from "@/components/trailers/trailer-grid-skeleton"
import { TrailerFilters, TrailerSort } from "@/components/trailers/trailer-filters"

export const metadata: Metadata = {
  title: "Food Trailer Rentals",
  description:
    "Browse our fleet of fully equipped commercial food trailer rentals. Daily, weekly and monthly rates with delivery available.",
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
        description="Inspection-ready commercial kitchens. Pick your dates, pick your rig."
      />
      <Suspense fallback={<CatalogLoading />}>
        <RentalsCatalog params={params} />
      </Suspense>
      <QuoteCTA
        title="Not sure which trailer fits?"
        description="Tell us your menu and volume and we'll recommend the right unit for the job."
        primaryLabel="Request a Quote"
        secondaryLabel="Rental Requirements"
        secondaryHref="/rental-requirements"
      />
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

  const [{ trailers, count, error }, categories, locations] = await Promise.all([
    queryPublicTrailers("rental", filters, page),
    getActiveCategories(),
    getActiveLocations(),
  ])

  const filterPanel = (
    <Suspense>
      <TrailerFilters
        categories={categories}
        locations={locations}
        mode="rental"
      />
    </Suspense>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <h2 className="mb-4 font-semibold">Filters</h2>
          {filterPanel}
        </aside>

        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {error
                ? "Results unavailable"
                : `${count} ${count === 1 ? "trailer" : "trailers"} available`}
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
                  <div className="px-4 pb-8">{filterPanel}</div>
                </SheetContent>
              </Sheet>
              <Suspense>
                <TrailerSort mode="rental" />
              </Suspense>
            </div>
          </div>

          {error ? (
            <EmptyState
              icon={AlertTriangle}
              title="We couldn't load the fleet just now."
              description="This is on our end. Refresh the page in a moment, or call us and we'll check availability for you."
              action={
                <Button variant="outline" asChild>
                  <Link href="/contact">Contact us</Link>
                </Button>
              }
            />
          ) : trailers.length > 0 ? (
            <>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {trailers.map((trailer, index) => (
                  <TrailerCard
                    key={trailer.id}
                    trailer={trailer}
                    mode="rental"
                    priority={index < 3}
                  />
                ))}
              </div>
              <PaginationNav
                page={page.page}
                pageCount={totalPages(count, page.pageSize)}
                searchParams={params}
                basePath="/rentals"
              />
            </>
          ) : (
            <EmptyState
              title="No trailers match these filters."
              description="Try widening your dates, price range or category — or tell us what you need and we'll find something that works."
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
