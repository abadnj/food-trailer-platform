import type { Metadata } from "next"
import Link from "next/link"

import { createAdminClient } from "@/lib/supabase/admin"
import { requirePortalCustomer } from "@/lib/db/portal"
import {
  CLOSED_RESERVATION_STATUSES,
  IN_PROGRESS_RESERVATION_STATUSES,
} from "@/lib/db/reservations"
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
import { HoldCountdown } from "@/components/reservations/hold-countdown"

export const metadata: Metadata = { title: "Your Reservations" }

type SearchParams = Record<string, string | string[] | undefined>

export default async function PortalReservationsPage({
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
          title="No reservations yet."
          description="Choose your dates on any trailer and we'll hold it while you finish."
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

  const { data, count, error } = await admin
    .from("reservations")
    .select(
      "id, reservation_number, reservation_status, start_at, end_at, estimated_total, deposit_required, hold_expires_at, approval_status, pickup_or_delivery, trailers(name, slug)",
      { count: "exact" }
    )
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .range(from, to)

  if (error) {
    return (
      <>
        <Header />
        <EmptyState
          title="We couldn't load your reservations."
          description="Refresh the page or try again in a moment."
        />
      </>
    )
  }

  const rows = data ?? []
  const active = rows.filter((row) =>
    [...IN_PROGRESS_RESERVATION_STATUSES, "confirmed"].includes(
      row.reservation_status
    )
  )
  const closed = rows.filter((row) =>
    CLOSED_RESERVATION_STATUSES.includes(
      row.reservation_status as (typeof CLOSED_RESERVATION_STATUSES)[number]
    )
  )

  return (
    <>
      <Header />

      {rows.length === 0 ? (
        <EmptyState
          title="No reservations yet."
          description="Choose your dates on any trailer and we'll hold it while you finish."
          action={
            <Button asChild>
              <Link href="/rentals">Browse trailers</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {active.length > 0 && (
            <Section title="In progress and confirmed">
              {active.map((row) => (
                <ReservationCard key={row.id} row={row} />
              ))}
            </Section>
          )}

          {closed.length > 0 && (
            <Section title="Expired, cancelled and completed">
              {closed.map((row) => (
                <ReservationCard key={row.id} row={row} />
              ))}
            </Section>
          )}

          <PaginationNav
            page={page.page}
            pageCount={totalPages(count ?? 0, page.pageSize)}
            searchParams={params}
            basePath="/portal/reservations"
          />
        </div>
      )}
    </>
  )
}

function Header() {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">Your reservations</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Requests in progress, confirmed bookings, and anything that has lapsed.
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

function ReservationCard({
  row,
}: {
  row: {
    id: string
    reservation_number: string
    reservation_status: string
    start_at: string
    end_at: string
    estimated_total: number
    deposit_required: number
    hold_expires_at: string | null
    pickup_or_delivery: string
    trailers: { name: string; slug: string } | null
  }
}) {
  const holding = row.reservation_status === "temporary_hold"

  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/portal/reservations/${row.id}`}
            className="font-semibold hover:underline"
          >
            {row.reservation_number}
          </Link>
          <p className="text-sm text-muted-foreground">
            {row.trailers?.name ?? "Trailer"}
          </p>
        </div>
        <StatusBadge status={row.reservation_status} />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Dates</dt>
          <dd>
            {formatDate(row.start_at)} – {formatDate(row.end_at)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">
            {row.pickup_or_delivery === "delivery" ? "Delivery" : "Collection"}
          </dt>
          <dd>
            {row.pickup_or_delivery === "delivery"
              ? "We deliver"
              : "You collect"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Estimated total</dt>
          <dd className="font-medium">
            {formatCurrency(Number(row.estimated_total))}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" asChild>
          <Link href={`/portal/reservations/${row.id}`}>View details</Link>
        </Button>
        {holding && row.trailers && (
          <Button size="sm" asChild>
            <Link href={`/reserve/${row.trailers.slug}`}>Continue</Link>
          </Button>
        )}
        {holding && row.hold_expires_at && (
          <HoldCountdown expiresAt={row.hold_expires_at} />
        )}
      </div>
    </div>
  )
}
