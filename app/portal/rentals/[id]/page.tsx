import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { createAdminClient } from "@/lib/supabase/admin"
import { loadOwnedRental, requirePortalCustomer } from "@/lib/db/portal"
import { loadCustomerDocuments, loadReadiness } from "@/lib/db/reservations"
import { formatDate, formatDateTime, formatEnumLabel } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/admin/status-badge"
import { PricingBreakdown } from "@/components/reservations/pricing-breakdown"
import { ReadinessList } from "@/components/reservations/readiness-list"
import { RentAgainDialog } from "@/components/portal/rent-again-dialog"
import {
  DocumentMissingBadge,
  DocumentStatusBadge,
} from "@/components/documents/document-status-badge"
import { REQUIRED_DOCUMENTS } from "@/components/documents/document-requirements"

export const metadata: Metadata = { title: "Rental" }

export default async function PortalRentalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { customerId } = await requirePortalCustomer()
  if (!customerId) notFound()

  const rental = await loadOwnedRental(id, customerId)
  if (!rental) notFound()

  const admin = createAdminClient()

  const [{ data: items }, documents, readiness, { data: history }] =
    await Promise.all([
      admin
        .from("rental_items")
        .select("item_type, description, quantity, unit_price, total")
        .eq("rental_id", rental.id)
        .order("sort_order"),
      loadCustomerDocuments(customerId),
      loadReadiness({
        customerId,
        approvalStatus: rental.approval_status,
        depositStatus: rental.deposit_status,
        startAt: rental.start_at,
      }),
      // Transitions only. internal_notes and staff reasons are never selected
      // for a customer-facing page.
      admin
        .from("rental_status_history")
        .select("id, new_status, created_at")
        .eq("rental_id", rental.id)
        .order("created_at", { ascending: false }),
    ])

  const trailer = rental.trailers as { name: string; slug: string } | null
  const address = rental.customer_addresses as {
    address_line_1: string
    city: string | null
    state: string | null
    postal_code: string | null
  } | null
  const location = rental.locations as {
    name: string
    city: string | null
  } | null

  return (
    <>
      <div className="mb-6">
        <Button variant="link" size="sm" className="px-0" asChild>
          <Link href="/portal/rentals">← All rentals</Link>
        </Button>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">
            {rental.rental_number}
          </h1>
          <StatusBadge status={rental.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {trailer?.name} · {formatDate(rental.start_at)} –{" "}
          {formatDate(rental.scheduled_end_at)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <section className="rounded-lg border bg-background p-4">
            <h2 className="text-sm font-semibold">Rental period</h2>
            <dl className="mt-2 space-y-1.5 text-sm">
              <Row label="Start" value={formatDate(rental.start_at)} />
              <Row
                label="Scheduled return"
                value={formatDate(rental.scheduled_end_at)}
              />
              {rental.actual_end_at && (
                <Row
                  label="Actually returned"
                  value={formatDate(rental.actual_end_at)}
                />
              )}
              <Row
                label={
                  rental.pickup_or_delivery === "delivery"
                    ? "Delivery address"
                    : "Collection"
                }
                value={
                  rental.pickup_or_delivery === "delivery"
                    ? address
                      ? [
                          address.address_line_1,
                          address.city,
                          address.state,
                          address.postal_code,
                        ]
                          .filter(Boolean)
                          .join(", ")
                      : "Address on file"
                    : location
                      ? `${location.name}${location.city ? `, ${location.city}` : ""}`
                      : "Our yard"
                }
              />
            </dl>
          </section>

          <PricingBreakdown
            items={items ?? null}
            subtotal={Number(rental.subtotal)}
            discountsTotal={Number(rental.discounts_total)}
            feesTotal={Number(rental.fees_total)}
            taxesTotal={Number(rental.taxes_total)}
            depositAmount={Number(rental.deposit_amount)}
            total={Number(rental.total_amount)}
            currency={rental.currency}
          />

          <section className="rounded-lg border bg-background p-4">
            <h2 className="text-sm font-semibold">Payment and deposit</h2>
            <dl className="mt-2 space-y-1.5 text-sm">
              <Row
                label="Security deposit"
                value={formatEnumLabel(rental.deposit_status)}
              />
              <Row
                label="Payment"
                value={formatEnumLabel(rental.payment_status)}
              />
              <Row
                label="Balance due"
                value={formatEnumLabel(rental.payment_status) === "Paid"
                  ? "Nothing outstanding"
                  : `$${Number(rental.balance_due).toFixed(2)}`}
              />
            </dl>
          </section>

          {rental.customer_notes && (
            <section className="rounded-lg border bg-background p-4">
              <h2 className="text-sm font-semibold">Notes</h2>
              <p className="mt-2 whitespace-pre-line text-sm">
                {rental.customer_notes}
              </p>
            </section>
          )}
        </div>

        <div className="space-y-6">
          <ReadinessList readiness={readiness} />

          <section className="rounded-lg border bg-background">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-sm font-semibold">Documents</h2>
              <Button variant="link" size="sm" className="px-0" asChild>
                <Link href="/portal/documents">Manage</Link>
              </Button>
            </div>
            <ul className="divide-y">
              {REQUIRED_DOCUMENTS.map((requirement) => {
                const doc = documents.find(
                  (d) =>
                    d.document_type === requirement.type &&
                    d.status !== "replaced"
                )
                return (
                  <li
                    key={requirement.type}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                  >
                    <span>{requirement.label}</span>
                    {doc ? (
                      <DocumentStatusBadge
                        status={doc.status}
                        verificationStatus={doc.verification_status}
                        expirationDate={doc.expiration_date}
                      />
                    ) : (
                      <DocumentMissingBadge />
                    )}
                  </li>
                )
              })}
            </ul>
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

          {rental.status === "completed" && trailer && (
            <div className="rounded-lg border bg-muted/30 p-4">
              <h2 className="text-sm font-semibold">Need it again?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                We&apos;ll reuse your details and any valid documents — you just
                pick new dates.
              </p>
              <div className="mt-3">
                <RentAgainDialog
                  rentalId={rental.id}
                  trailerName={trailer.name}
                  trailerSlug={trailer.slug}
                />
              </div>
            </div>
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
