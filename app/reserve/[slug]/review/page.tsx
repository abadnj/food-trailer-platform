import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { createAdminClient } from "@/lib/supabase/admin"
import { getAccessibleReservation } from "@/lib/reservations/access"
import { loadCustomerDocuments, loadReadiness } from "@/lib/db/reservations"
import { customerDisplayName, formatDate, formatEnumLabel } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { PricingBreakdown, type BreakdownItem } from "@/components/reservations/pricing-breakdown"
import { ReadinessList } from "@/components/reservations/readiness-list"
import { SubmitReservation } from "@/components/reservations/submit-reservation"
import {
  DocumentMissingBadge,
  DocumentStatusBadge,
} from "@/components/documents/document-status-badge"
import { REQUIRED_DOCUMENTS } from "@/components/documents/document-requirements"

export const metadata: Metadata = { title: "Review" }

export default async function ReviewStepPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const reservation = await getAccessibleReservation()
  if (!reservation) return null

  if (!reservation.customer_id) {
    redirect(`/reserve/${slug}/customer`)
  }

  const admin = createAdminClient()

  const [{ data: customer }, { data: address }, documents, readiness] =
    await Promise.all([
      admin
        .from("customers")
        .select("first_name, last_name, company_name, email, phone")
        .eq("id", reservation.customer_id)
        .maybeSingle(),
      reservation.delivery_address_id
        ? admin
            .from("customer_addresses")
            .select("address_line_1, address_line_2, city, state, postal_code")
            .eq("id", reservation.delivery_address_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      loadCustomerDocuments(reservation.customer_id),
      loadReadiness({
        customerId: reservation.customer_id,
        approvalStatus: reservation.approval_status,
        depositStatus: reservation.deposit_status,
        startAt: reservation.start_at,
      }),
    ])

  const breakdown = reservation.pricing_breakdown as {
    items?: BreakdownItem[]
  } | null

  // Named honestly so the submit button can say what is genuinely outstanding
  // rather than implying the booking is done.
  const outstanding: string[] = []
  if (readiness) {
    if (readiness.documents_required) {
      if (readiness.drivers_license !== "approved") {
        outstanding.push("driver's licence approval")
      }
      if (readiness.insurance !== "approved") {
        outstanding.push("insurance approval")
      }
    }
    if (readiness.approval !== "satisfied") outstanding.push("our approval")
    if (readiness.deposit !== "satisfied") outstanding.push("the deposit")
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Review your reservation</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Check everything below, then send it to us.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-background p-4">
          <h3 className="text-sm font-semibold">Rental period</h3>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Start</dt>
              <dd>{formatDate(reservation.start_at)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Return</dt>
              <dd>{formatDate(reservation.end_at)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Reservation</dt>
              <dd className="font-medium">{reservation.reservation_number}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border bg-background p-4">
          <h3 className="text-sm font-semibold">
            {reservation.pickup_or_delivery === "delivery"
              ? "Delivery"
              : "Collection"}
          </h3>
          <div className="mt-2 space-y-1 text-sm">
            {reservation.pickup_or_delivery === "delivery" ? (
              <>
                {address ? (
                  <p>
                    {address.address_line_1}
                    {address.address_line_2 ? `, ${address.address_line_2}` : ""}
                    {address.city ? `, ${address.city}` : ""}
                    {address.state ? `, ${address.state}` : ""}{" "}
                    {address.postal_code ?? ""}
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    We&apos;ll confirm the delivery address with you.
                  </p>
                )}
                {reservation.delivery_miles !== null && (
                  <p className="text-xs text-muted-foreground">
                    Approximately {Number(reservation.delivery_miles)} miles from
                    our yard.
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">
                You&apos;ll collect the trailer from our yard.
              </p>
            )}
          </div>
        </div>
      </div>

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

      <div className="rounded-lg border bg-background p-4">
        <h3 className="text-sm font-semibold">Your details</h3>
        <dl className="mt-2 space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Name</dt>
            <dd>{customer ? customerDisplayName(customer) : "—"}</dd>
          </div>
          {customer?.company_name && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Business</dt>
              <dd>{customer.company_name}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="truncate">{customer?.email ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Phone</dt>
            <dd>{customer?.phone ?? "—"}</dd>
          </div>
        </dl>
        <Button variant="link" size="sm" className="mt-1 px-0" asChild>
          <Link href={`/reserve/${slug}/customer`}>Edit details</Link>
        </Button>
      </div>

      <div className="rounded-lg border bg-background">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-sm font-semibold">Documents</h3>
          <Button variant="link" size="sm" className="px-0" asChild>
            <Link href={`/reserve/${slug}/documents`}>Manage</Link>
          </Button>
        </div>
        <ul className="divide-y">
          {REQUIRED_DOCUMENTS.map((requirement) => {
            const existing = documents.find(
              (doc) =>
                doc.document_type === requirement.type && doc.status !== "replaced"
            )
            return (
              <li
                key={requirement.type}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
              >
                <span>{requirement.label}</span>
                {existing ? (
                  <DocumentStatusBadge
                    status={existing.status}
                    verificationStatus={existing.verification_status}
                    expirationDate={existing.expiration_date}
                  />
                ) : (
                  <DocumentMissingBadge />
                )}
              </li>
            )
          })}
        </ul>
      </div>

      <ReadinessList readiness={readiness} />

      <div className="rounded-lg border bg-background p-4">
        <p className="text-sm">
          <span className="font-medium">Current status:</span>{" "}
          {formatEnumLabel(reservation.reservation_status)}
        </p>
      </div>

      <SubmitReservation
        confirmationHref={`/reserve/${slug}/confirmation`}
        outstanding={outstanding}
      />
    </section>
  )
}
