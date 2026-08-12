import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, SlidersHorizontal } from "lucide-react"

import {
  getActiveCategories,
  getActiveLocations,
  getCatalogManufacturers,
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
  title: "Food Trailers for Sale",
  description:
    "Turnkey commercial food trailers for sale — inspected, serviced and ready to operate. Browse current inventory and request a purchase quote.",
  alternates: { canonical: "/sales" },
  openGraph: {
    title: "Food Trailers for Sale",
    description: "Turnkey food trailers, inspected and ready to operate.",
    url: "/sales",
  },
}

type SearchParams = Record<string, string | string[] | undefined>

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams

  return (
    <>
      <PageHeader
        eyebrow="For sale"
        title="Food trailers for sale"
        description="Turnkey rigs, inspected and serviced before they leave our yard."
      />
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <TrailerGridSkeleton />
          </div>
        }
      >
        <SalesCatalog params={params} />
      </Suspense>
      <QuoteCTA
        title="Looking for something we don't have?"
        description="We build custom trailers to spec. Tell us what your menu needs and we'll scope the build."
        primaryLabel="Build a Custom Trailer"
        primaryHref="/custom-builds"
        secondaryLabel="Request Purchase Quote"
        secondaryHref="/quote?type=sale"
      />
    </>
  )
}

async function SalesCatalog({ params }: { params: SearchParams }) {
  const filters = parseCatalogFilters(params)
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)

  const [{ trailers, count, error }, categories, locations, manufacturers] =
    await Promise.all([
      queryPublicTrailers("sale", filters, page),
      getActiveCategories(),
      getActiveLocations(),
      getCatalogManufacturers("sale"),
    ])

  const filterPanel = (
    <Suspense>
      <TrailerFilters
        categories={categories}
        locations={locations}
        manufacturers={manufacturers}
        mode="sale"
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
                : `${count} ${count === 1 ? "trailer" : "trailers"} for sale`}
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
                <TrailerSort mode="sale" />
              </Suspense>
            </div>
          </div>

          {error ? (
            <EmptyState
              icon={AlertTriangle}
              title="We couldn't load inventory just now."
              description="This is on our end. Refresh in a moment, or contact us and we'll send you the current list."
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
                    mode="sale"
                    priority={index < 3}
                  />
                ))}
              </div>
              <PaginationNav
                page={page.page}
                pageCount={totalPages(count, page.pageSize)}
                searchParams={params}
                basePath="/sales"
              />
            </>
          ) : (
            <EmptyState
              title="No trailers match these filters."
              description="Inventory moves fast. Tell us what you're after and we'll let you know when it lands — or build it new."
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  <Button variant="outline" asChild>
                    <Link href="/sales">Clear filters</Link>
                  </Button>
                  <Button asChild>
                    <Link href="/custom-builds">Build a custom trailer</Link>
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
