import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { createAdminClient } from "@/lib/supabase/admin"
import { loadOwnedReservation, requirePortalCustomer } from "@/lib/db/portal"
import {
  IN_PROGRESS_RESERVATION_STATUSES,
  loadCustomerDocuments,
  loadReadiness,
} from "@/lib/db/reservations"
import { formatDate, formatDateTime, formatEnumLabel } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  PricingBreakdown,
  type BreakdownItem,
} from "@/components/reservations/pricing-breakdown"
import { ReadinessList } from "@/components/reservations/readiness-list"
import { HoldCountdown } from "@/components/reservations/hold-countdown"
import { DocumentRequirements } from "@/components/documents/document-requirements"

export const metadata: Metadata = { title: "Reservation" }

export default async function PortalReservationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { customerId } = await requirePortalCustomer()
  if (!customerId) notFound()

  // Filtered by customer, so another customer's reservation is simply not found.
  const reservation = await loadOwnedReservation(id, customerId)
  if (!reservation) notFound()

  const admin = createAdminClient()

  const [documents, readiness, { data: history }] = await Promise.all([
    loadCustomerDocuments(customerId),
    loadReadiness({
      customerId,
      approvalStatus: reservation.approval_status,
      depositStatus: reservation.deposit_status,
      startAt: reservation.start_at,
    }),
    // Only the transitions themselves — staff reasons can contain internal
    // context, so they are deliberately not selected here.
    admin
      .from("reservation_status_history")
      .select("id, previous_status, new_status, created_at")
      .eq("reservation_id", reservation.id)
      .order("created_at", { ascending: false }),
  ])

  const breakdown = reservation.pricing_breakdown as {
    items?: BreakdownItem[]
  } | null

  const trailer = reservation.trailers as { name: string; slug: string } | null
  const address = reservation.customer_addresses as {
    address_line_1: string
    address_line_2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
  } | null
  const location = reservation.locations as {
    name: string
    city: string | null
    state: string | null
  } | null

  const inProgress = IN_PROGRESS_RESERVATION_STATUSES.includes(
    reservation.reservation_status as (typeof IN_PROGRESS_RESERVATION_STATUSES)[number]
  )

  return (
    <>
      <div className="mb-6">
        <Button variant="link" size="sm" className="px-0" asChild>
          <Link href="/portal/reservations">← All reservations</Link>
        </Button>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">
            {reservation.reservation_number}
          </h1>
          <StatusBadge status={reservation.reservation_status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {trailer?.name} · {formatDate(reservation.start_at)} –{" "}
          {formatDate(reservation.end_at)}
        </p>
      </div>

      {reservation.reservation_status === "temporary_hold" &&
        reservation.hold_expires_at && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3">
            <HoldCountdown expiresAt={reservation.hold_expires_at} />
            {trailer && (
              <Button size="sm" asChild>
                <Link href={`/reserve/${trailer.slug}`}>
                  Finish this reservation
                </Link>
              </Button>
            )}
          </div>
        )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <section className="rounded-lg border bg-background p-4">
            <h2 className="text-sm font-semibold">Rental period</h2>
            <dl className="mt-2 space-y-1.5 text-sm">
              <Row label="Start" value={formatDate(reservation.start_at)} />
              <Row label="Return" value={formatDate(reservation.end_at)} />
              <Row
                label={
                  reservation.pickup_or_delivery === "delivery"
                    ? "Delivery"
                    : "Collection"
                }
                value={
                  reservation.pickup_or_delivery === "delivery"
                    ? address
                      ? [
                          address.address_line_1,
                          address.city,
                          address.state,
                          address.postal_code,
                        ]
                          .filter(Boolean)
                          .join(", ")
                      : "Address to be confirmed"
                    : location
                      ? `${location.name}${location.city ? `, ${location.city}` : ""}`
                      : "From our yard"
                }
              />
              {reservation.delivery_miles !== null && (
                <Row
                  label="Distance"
                  value={`About ${Number(reservation.delivery_miles)} miles`}
                />
              )}
            </dl>
          </section>

          <PricingBreakdown
            items={breakdown?.items ?? null}
            subtotal={Number(reservation.estimated_subtotal)}
            discountsTotal={Number(reservation.discounts_total)}
            feesTotal={Number(reservation.fees_total)}
            taxesTotal={Number(reservation.taxes_total)}
            depositAmount={Number(reservation.deposit_required)}
            total={Number(reservation.estimated_total)}
            currency={reservation.currency}
          />

          <section className="rounded-lg border bg-background p-4">
            <h2 className="text-sm font-semibold">Deposit and approval</h2>
            <dl className="mt-2 space-y-1.5 text-sm">
              <Row
                label="Security deposit"
                value={formatEnumLabel(reservation.deposit_status)}
              />
              <Row
                label="Approval"
                value={formatEnumLabel(reservation.approval_status)}
              />
            </dl>
          </section>
        </div>

        <div className="space-y-6">
          <ReadinessList readiness={readiness} />

          <section>
            <h2 className="mb-3 text-sm font-semibold">Your documents</h2>
            <DocumentRequirements
              documents={documents}
              rentalStartDate={reservation.start_at}
              reservationId={reservation.id}
            />
          </section>

          {(history ?? []).length > 0 && (
            <section className="rounded-lg border bg-background">
              <h2 className="border-b px-4 py-3 text-sm font-semibold">
                Progress
              </h2>
              <ol className="divide-y">
                {history!.map((entry) => (
                  <li key={entry.id} className="px-4 py-2.5 text-sm">
                    <p className="font-medium">
                      {formatEnumLabel(entry.new_status)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(entry.created_at)}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {inProgress && trailer && (
            <Button asChild className="w-full">
              <Link href={`/reserve/${trailer.slug}`}>
                Continue this reservation
              </Link>
            </Button>
          )}
        </div>
      </div>
    </>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  )
}
