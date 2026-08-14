import type { Metadata } from "next"
import Link from "next/link"

import { createAdminClient } from "@/lib/supabase/admin"
import { requirePortalCustomer } from "@/lib/db/portal"
import {
  DEFAULT_PAGE_SIZE,
  pageRange,
  parsePageParams,
  totalPages,
} from "@/lib/db/pagination"
import { formatCurrency, formatDate } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"
import { RentAgainDialog } from "@/components/portal/rent-again-dialog"

export const metadata: Metadata = { title: "Your Rentals" }

type SearchParams = Record<string, string | string[] | undefined>

export default async function PortalRentalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { customerId } = await requirePortalCustomer()
  const params = await searchParams
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)

  if (!customerId) {
    return (
      <>
        <Header />
        <EmptyState
          title="No rentals yet."
          description="Once a reservation is confirmed it becomes a rental and appears here."
          action={
            <Button asChild>
              <Link href="/rentals">Browse trailers</Link>
            </Button>
          }
        />
      </>
    )
  }

  const admin = createAdminClient()
  const [from, to] = pageRange(page)

  // Paginated because rental history grows without bound — loading a customer's
  // entire history to render one page would get slower every time they rent.
  const { data, count, error } = await admin
    .from("rentals")
    .select(
      "id, rental_number, status, start_at, scheduled_end_at, actual_end_at, total_amount, deposit_status, pickup_or_delivery, trailers(name, slug)",
      { count: "exact" }
    )
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .order("start_at", { ascending: false })
    .range(from, to)

  if (error) {
    return (
      <>
        <Header />
        <EmptyState
          title="We couldn't load your rentals."
          description="Refresh the page or try again in a moment."
        />
      </>
    )
  }

  const rows = data ?? []
  const today = new Date().toISOString().slice(0, 10)

  const current = rows.filter((row) => row.status === "active")
  const upcoming = rows.filter(
    (row) =>
      row.status !== "active" &&
      row.status !== "completed" &&
      row.status !== "cancelled" &&
      row.start_at.slice(0, 10) >= today
  )
  const past = rows.filter(
    (row) => row.status === "completed" || row.status === "cancelled"
  )
  const other = rows.filter(
    (row) =>
      !current.includes(row) && !upcoming.includes(row) && !past.includes(row)
  )

  return (
    <>
      <Header />

      {rows.length === 0 ? (
        <EmptyState
          title="No rentals yet."
          description="Once a reservation is confirmed it becomes a rental and appears here."
          action={
            <Button asChild>
              <Link href="/rentals">Browse trailers</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {current.length > 0 && (
            <Section title="Out with you now">
              {current.map((row) => (
                <RentalCard key={row.id} row={row} />
              ))}
            </Section>
          )}
          {upcoming.length > 0 && (
            <Section title="Upcoming">
              {upcoming.map((row) => (
                <RentalCard key={row.id} row={row} />
              ))}
            </Section>
          )}
          {other.length > 0 && (
            <Section title="In progress">
              {other.map((row) => (
                <RentalCard key={row.id} row={row} />
              ))}
            </Section>
          )}
          {past.length > 0 && (
            <Section title="Past rentals">
              {past.map((row) => (
                <RentalCard key={row.id} row={row} showRentAgain />
              ))}
            </Section>
          )}

          <PaginationNav
            page={page.page}
            pageCount={totalPages(count ?? 0, page.pageSize)}
            searchParams={params}
            basePath="/portal/rentals"
          />
        </div>
      )}
    </>
  )
}

function Header() {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">Your rentals</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Current, upcoming and past rentals.
      </p>
    </div>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <div className="grid gap-3">{children}</div>
    </section>
  )
}

function RentalCard({
  row,
  showRentAgain = false,
}: {
  row: {
    id: string
    rental_number: string
    status: string
    start_at: string
    scheduled_end_at: string
    actual_end_at: string | null
    total_amount: number
    pickup_or_delivery: string
    trailers: { name: string; slug: string } | null
  }
  showRentAgain?: boolean
}) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/portal/rentals/${row.id}`}
            className="font-semibold hover:underline"
          >
            {row.rental_number}
          </Link>
          <p className="text-sm text-muted-foreground">
            {row.trailers?.name ?? "Trailer"}
          </p>
        </div>
        <StatusBadge status={row.status} />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Dates</dt>
          <dd>
            {formatDate(row.start_at)} – {formatDate(row.scheduled_end_at)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">
            {row.pickup_or_delivery === "delivery" ? "Delivery" : "Collection"}
          </dt>
          <dd>
            {row.pickup_or_delivery === "delivery"
              ? "We delivered"
              : "You collected"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Total</dt>
          <dd className="font-medium">
            {formatCurrency(Number(row.total_amount))}
          </dd>
        </div>
      </dl>

      {row.actual_end_at && (
        <p className="mt-2 text-xs text-muted-foreground">
          Returned {formatDate(row.actual_end_at)}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild>
          <Link href={`/portal/rentals/${row.id}`}>View details</Link>
        </Button>
        {showRentAgain && row.status === "completed" && row.trailers && (
          <RentAgainDialog
            rentalId={row.id}
            trailerName={row.trailers.name}
            trailerSlug={row.trailers.slug}
          />
        )}
      </div>
    </div>
  )
}
