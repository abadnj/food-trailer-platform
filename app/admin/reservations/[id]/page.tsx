import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/auth/permissions"
import { createAdminClient } from "@/lib/supabase/admin"
import { loadCustomerDocuments, loadReadiness } from "@/lib/db/reservations"
import { labelForType } from "@/lib/documents/shared"
import {
  customerDisplayName,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { ReservationActions } from "@/components/admin/reservation-actions"
import { ActivityTimeline } from "@/components/admin/activity-timeline"
import {
  PricingBreakdown,
  type BreakdownItem,
} from "@/components/reservations/pricing-breakdown"
import { ReadinessList } from "@/components/reservations/readiness-list"
import { HoldCountdown } from "@/components/reservations/hold-countdown"
import { DocumentPreviewButton } from "@/components/documents/document-preview-button"
import { DocumentStatusBadge } from "@/components/documents/document-status-badge"
import { DocumentReviewControls } from "@/components/admin/document-review-controls"

export const metadata: Metadata = { title: "Reservation" }

export default async function AdminReservationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { permissions } = await requirePermission("reservations.view")

  const admin = createAdminClient()
  const { data: reservation } = await admin
    .from("reservations")
    .select(
      "*, trailers(id, name, slug, unit_number, status), customers(id, first_name, last_name, company_name, email, phone), locations(name, city, state), customer_addresses(address_line_1, address_line_2, city, state, postal_code)"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()

  if (!reservation) notFound()

  const [documents, readiness, { data: history }, { data: activity }, { data: blocks }] =
    await Promise.all([
      reservation.customer_id
        ? loadCustomerDocuments(reservation.customer_id)
        : Promise.resolve([]),
      loadReadiness({
        customerId: reservation.customer_id,
        approvalStatus: reservation.approval_status,
        depositStatus: reservation.deposit_status,
        startAt: reservation.start_at,
      }),
      admin
        .from("reservation_status_history")
        .select("id, previous_status, new_status, reason, created_at, changed_by")
        .eq("reservation_id", reservation.id)
        .order("created_at", { ascending: false }),
      admin
        .from("activity_logs")
        .select("id, activity_type, description, created_at, user_id")
        .eq("entity_type", "reservation")
        .eq("entity_id", reservation.id)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("trailer_availability_blocks")
        .select("id, start_at, end_at, block_type, status, reason")
        .eq("related_entity_type", "reservation")
        .eq("related_entity_id", reservation.id),
    ])

  const trailer = reservation.trailers as {
    id: string
    name: string
    slug: string
    unit_number: string
    status: string
  } | null
  const customer = reservation.customers as {
    id: string
    first_name: string | null
    last_name: string | null
    company_name: string | null
    email: string | null
    phone: string | null
  } | null
  const address = reservation.customer_addresses as {
    address_line_1: string
    address_line_2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
  } | null
  const location = reservation.locations as { name: string } | null

  const breakdown = reservation.pricing_breakdown as {
    items?: BreakdownItem[]
    delivery?: { description?: string; chargedMiles?: number; perMileFee?: number }
  } | null

  return (
    <>
      <AdminPageHeader
        title={reservation.reservation_number}
        description={`${trailer?.name ?? "Trailer"} · ${formatDate(reservation.start_at)} – ${formatDate(reservation.end_at)}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={reservation.reservation_status} />
            {reservation.reservation_status === "temporary_hold" &&
              reservation.hold_expires_at && (
                <HoldCountdown expiresAt={reservation.hold_expires_at} />
              )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <Tabs defaultValue="overview">
            <TabsList className="flex-wrap">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="pricing">Pricing</TabsTrigger>
              <TabsTrigger value="documents">Documents</TabsTrigger>
              <TabsTrigger value="history">Status history</TabsTrigger>
              <TabsTrigger value="activity">Activity</TabsTrigger>
              <TabsTrigger value="availability">Availability</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4 pt-4">
              <Section title="Booking">
                <Row label="Reservation" value={reservation.reservation_number} />
                <Row label="Start" value={formatDate(reservation.start_at)} />
                <Row label="Return" value={formatDate(reservation.end_at)} />
                <Row
                  label="Fulfilment"
                  value={
                    reservation.pickup_or_delivery === "delivery"
                      ? "Delivery"
                      : "Customer pickup"
                  }
                />
                {reservation.pickup_or_delivery === "delivery" && (
                  <Row
                    label="Delivery address"
                    value={
                      address
                        ? [
                            address.address_line_1,
                            address.address_line_2,
                            address.city,
                            address.state,
                            address.postal_code,
                          ]
                            .filter(Boolean)
                            .join(", ")
                        : "Not provided"
                    }
                  />
                )}
                {reservation.delivery_miles !== null && (
                  <Row
                    label="Distance"
                    value={`${Number(reservation.delivery_miles)} miles (customer-entered)`}
                  />
                )}
                <Row label="Source" value={formatEnumLabel(reservation.source)} />
                <Row label="Location" value={location?.name ?? "—"} />
                <Row
                  label="Created"
                  value={formatDateTime(reservation.created_at)}
                />
              </Section>

              <Section title="Trailer">
                {trailer ? (
                  <>
                    <Row label="Name" value={trailer.name} />
                    <Row label="Unit" value={trailer.unit_number} />
                    <Row
                      label="Current status"
                      value={formatEnumLabel(trailer.status)}
                    />
                    <div className="pt-1">
                      <Button variant="link" size="sm" className="px-0" asChild>
                        <Link href={`/admin/trailers/${trailer.id}`}>
                          Open trailer
                        </Link>
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Trailer record unavailable.
                  </p>
                )}
              </Section>

              <Section title="Customer">
                {customer ? (
                  <>
                    <Row label="Name" value={customerDisplayName(customer)} />
                    {customer.company_name && (
                      <Row label="Business" value={customer.company_name} />
                    )}
                    <Row label="Email" value={customer.email ?? "—"} />
                    <Row label="Phone" value={customer.phone ?? "—"} />
                    <div className="pt-1">
                      <Button variant="link" size="sm" className="px-0" asChild>
                        <Link href={`/admin/customers/${customer.id}`}>
                          Open customer
                        </Link>
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Not yet linked to a customer — the visitor hasn&apos;t signed
                    in.
                  </p>
                )}
              </Section>

              {reservation.customer_notes && (
                <Section title="Customer notes">
                  <p className="whitespace-pre-line text-sm">
                    {reservation.customer_notes}
                  </p>
                </Section>
              )}

              {reservation.internal_notes && (
                <Section title="Internal notes">
                  <p className="whitespace-pre-line text-sm">
                    {reservation.internal_notes}
                  </p>
                </Section>
              )}
            </TabsContent>

            <TabsContent value="pricing" className="space-y-4 pt-4">
              <PricingBreakdown
                items={breakdown?.items ?? null}
                subtotal={Number(reservation.estimated_subtotal)}
                discountsTotal={Number(reservation.discounts_total)}
                feesTotal={Number(reservation.fees_total)}
                taxesTotal={Number(reservation.taxes_total)}
                depositAmount={Number(reservation.deposit_required)}
                total={Number(reservation.estimated_total)}
                currency={reservation.currency}
                note="Calculated server-side from trailer rates, pricing rules and delivery configuration. Not editable from this screen."
              />
              <Section title="Deposit">
                <Row
                  label="Status"
                  value={formatEnumLabel(reservation.deposit_status)}
                />
                <Row
                  label="Amount"
                  value={`$${Number(reservation.deposit_required).toFixed(2)}`}
                />
              </Section>
            </TabsContent>

            <TabsContent value="documents" className="space-y-3 pt-4">
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No documents uploaded yet.
                </p>
              ) : (
                <ul className="grid gap-3">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="rounded-lg border bg-background p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium">
                            {labelForType(doc.document_type)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Uploaded {formatDateTime(doc.created_at)} · version{" "}
                            {doc.version}
                            {doc.expiration_date
                              ? ` · expires ${formatDate(doc.expiration_date)}`
                              : ""}
                          </p>
                          {doc.rejection_reason && (
                            <p className="mt-1 text-xs text-destructive">
                              Rejected: {doc.rejection_reason}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <DocumentStatusBadge
                            status={doc.status}
                            verificationStatus={doc.verification_status}
                            expirationDate={doc.expiration_date}
                          />
                          {permissions.has("documents.view") && (
                            <DocumentPreviewButton documentId={doc.id} />
                          )}
                        </div>
                      </div>
                      <DocumentReviewControls
                        documentId={doc.id}
                        canVerify={permissions.has("documents.verify")}
                        canReject={permissions.has("documents.reject")}
                        alreadyDecided={doc.verification_status !== "pending"}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="history" className="pt-4">
              {(history ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No status changes recorded yet.
                </p>
              ) : (
                <ol className="divide-y rounded-lg border bg-background">
                  {history!.map((entry) => (
                    <li key={entry.id} className="px-4 py-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.previous_status && (
                          <>
                            <span className="text-muted-foreground">
                              {formatEnumLabel(entry.previous_status)}
                            </span>
                            <span aria-hidden>→</span>
                          </>
                        )}
                        <span className="font-medium">
                          {formatEnumLabel(entry.new_status)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(entry.created_at)}
                        </span>
                      </div>
                      {entry.reason && (
                        <p className="mt-1 text-muted-foreground">
                          {entry.reason}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                Status history is append-only and cannot be edited here.
              </p>
            </TabsContent>

            <TabsContent value="activity" className="pt-4">
              <ActivityTimeline
                entries={(activity ?? []).map((entry) => ({
                  id: entry.id,
                  activity_type: entry.activity_type,
                  description: entry.description,
                  created_at: entry.created_at,
                }))}
              />
            </TabsContent>

            <TabsContent value="availability" className="pt-4">
              {(blocks ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  This reservation owns no availability block.
                </p>
              ) : (
                <ul className="divide-y rounded-lg border bg-background">
                  {blocks!.map((block) => (
                    <li key={block.id} className="px-4 py-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {formatDate(block.start_at)} –{" "}
                          {formatDate(block.end_at)}
                        </span>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={block.block_type} />
                          <StatusBadge status={block.status} />
                        </div>
                      </div>
                      {block.reason && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {block.reason}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                While this block is active the trailer cannot be booked by anyone
                else for these dates.
              </p>
            </TabsContent>
          </Tabs>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <ReadinessList readiness={readiness} />

          <div className="rounded-lg border bg-background p-4">
            <h2 className="mb-3 text-sm font-semibold">Actions</h2>
            <ReservationActions
              reservationId={reservation.id}
              status={reservation.reservation_status}
              approvalStatus={reservation.approval_status}
              readyForRelease={readiness?.ready_for_release ?? false}
              can={{
                approve: permissions.has("reservations.approve"),
                cancel: permissions.has("reservations.cancel"),
                edit: permissions.has("reservations.edit"),
                convert: permissions.has("rentals.create"),
              }}
            />
          </div>
        </aside>
      </div>
    </>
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
    <section className="rounded-lg border bg-background p-4">
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <dl className="space-y-1.5 text-sm">{children}</dl>
    </section>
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
