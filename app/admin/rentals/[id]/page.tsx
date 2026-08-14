import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/auth/permissions"
import { createAdminClient } from "@/lib/supabase/admin"
import { loadCustomerDocuments, loadReadiness } from "@/lib/db/reservations"
import { labelForType } from "@/lib/documents/shared"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { ActivityTimeline } from "@/components/admin/activity-timeline"
import { RentalActions } from "@/components/admin/rental-actions"
import { RentalNotesForm } from "@/components/admin/rental-notes-form"
import { PricingBreakdown } from "@/components/reservations/pricing-breakdown"
import { ReadinessList } from "@/components/reservations/readiness-list"
import { DocumentPreviewButton } from "@/components/documents/document-preview-button"
import { DocumentStatusBadge } from "@/components/documents/document-status-badge"

export const metadata: Metadata = { title: "Rental" }

export default async function AdminRentalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { permissions } = await requirePermission("rentals.view")

  const admin = createAdminClient()
  const { data: rental } = await admin
    .from("rentals")
    .select(
      "*, trailers(id, name, slug, unit_number, status), customers(id, first_name, last_name, company_name, email, phone), locations!rentals_location_id_fkey(name, city, state), customer_addresses(address_line_1, address_line_2, city, state, postal_code)"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()

  if (!rental) notFound()

  const [
    { data: items },
    documents,
    readiness,
    { data: history },
    { data: activity },
    { data: blocks },
    { data: transitions },
  ] = await Promise.all([
    admin
      .from("rental_items")
      .select("item_type, description, quantity, unit_price, total")
      .eq("rental_id", rental.id)
      .order("sort_order"),
    loadCustomerDocuments(rental.customer_id),
    loadReadiness({
      customerId: rental.customer_id,
      approvalStatus: rental.approval_status,
      depositStatus: rental.deposit_status,
      startAt: rental.start_at,
    }),
    admin
      .from("rental_status_history")
      .select("id, previous_status, new_status, reason, created_at")
      .eq("rental_id", rental.id)
      .order("created_at", { ascending: false }),
    admin
      .from("activity_logs")
      .select("id, activity_type, description, created_at")
      .eq("entity_type", "rental")
      .eq("entity_id", rental.id)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("trailer_availability_blocks")
      .select("id, start_at, end_at, block_type, status, reason")
      .eq("related_entity_type", "rental")
      .eq("related_entity_id", rental.id),
    // The legal next steps come from the transition table, so the UI offers only
    // moves the server will accept.
    admin
      .from("rental_transitions")
      .select("to_status, requires_reason")
      .eq("from_status", rental.status),
  ])

  const trailer = rental.trailers as {
    id: string
    name: string
    unit_number: string
    status: string
  } | null
  const customer = rental.customers as {
    id: string
    first_name: string | null
    last_name: string | null
    company_name: string | null
    email: string | null
    phone: string | null
  } | null
  const address = rental.customer_addresses as {
    address_line_1: string
    address_line_2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
  } | null
  const location = rental.locations as { name: string } | null

  const allowed = (transitions ?? []).map((t) => t.to_status)
  const reasonRequired = (transitions ?? [])
    .filter((t) => t.requires_reason)
    .map((t) => t.to_status.replace(/_/g, " "))

  return (
    <>
      <AdminPageHeader
        title={rental.rental_number}
        description={`${trailer?.name ?? "Trailer"} · ${formatDate(rental.start_at)} – ${formatDate(rental.scheduled_end_at)}`}
        actions={<StatusBadge status={rental.status} />}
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
              <TabsTrigger value="notes">Notes</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-4 pt-4">
              <Section title="Rental">
                <Row label="Number" value={rental.rental_number} />
                <Row label="Start" value={formatDate(rental.start_at)} />
                <Row
                  label="Scheduled return"
                  value={formatDate(rental.scheduled_end_at)}
                />
                {rental.actual_end_at && (
                  <Row
                    label="Actual return"
                    value={formatDateTime(rental.actual_end_at)}
                  />
                )}
                <Row label="Type" value={formatEnumLabel(rental.rental_type)} />
                <Row
                  label="Fulfilment"
                  value={
                    rental.pickup_or_delivery === "delivery"
                      ? "Delivery"
                      : "Customer pickup"
                  }
                />
                {rental.pickup_or_delivery === "delivery" && address && (
                  <Row
                    label="Delivery address"
                    value={[
                      address.address_line_1,
                      address.address_line_2,
                      address.city,
                      address.state,
                      address.postal_code,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  />
                )}
                <Row label="Location" value={location?.name ?? "—"} />
                <Row
                  label="Approval"
                  value={formatEnumLabel(rental.approval_status)}
                />
                {rental.reservation_id && (
                  <div className="pt-1">
                    <Button variant="link" size="sm" className="px-0" asChild>
                      <Link href={`/admin/reservations/${rental.reservation_id}`}>
                        View originating reservation
                      </Link>
                    </Button>
                  </div>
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
                    Customer record unavailable.
                  </p>
                )}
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
            </TabsContent>

            <TabsContent value="pricing" className="space-y-4 pt-4">
              <PricingBreakdown
                items={items ?? null}
                subtotal={Number(rental.subtotal)}
                discountsTotal={Number(rental.discounts_total)}
                feesTotal={Number(rental.fees_total)}
                taxesTotal={Number(rental.taxes_total)}
                depositAmount={Number(rental.deposit_amount)}
                total={Number(rental.total_amount)}
                currency={rental.currency}
                note="Copied from the reservation at conversion, plus any extension charges. Not editable here."
              />
              <Section title="Money">
                <Row
                  label="Balance due"
                  value={formatCurrency(Number(rental.balance_due))}
                />
                <Row
                  label="Payment"
                  value={formatEnumLabel(rental.payment_status)}
                />
                <Row
                  label="Deposit"
                  value={formatEnumLabel(rental.deposit_status)}
                />
              </Section>
            </TabsContent>

            <TabsContent value="documents" className="pt-4">
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No documents on file for this customer.
                </p>
              ) : (
                <ul className="grid gap-3">
                  {documents.map((doc) => (
                    <li
                      key={doc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-4"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">
                          {labelForType(doc.document_type)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Version {doc.version}
                          {doc.expiration_date
                            ? ` · expires ${formatDate(doc.expiration_date)}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <DocumentStatusBadge
                          status={doc.status}
                          verificationStatus={doc.verification_status}
                          expirationDate={doc.expiration_date}
                        />
                        {permissions.has("documents.view") && (
                          <DocumentPreviewButton documentId={doc.id} />
                        )}
                      </div>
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
                Append-only; history cannot be edited.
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
                  This rental owns no availability block.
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
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                Completing or cancelling this rental releases its block, freeing
                the dates.
              </p>
            </TabsContent>

            <TabsContent value="notes" className="pt-4">
              {permissions.has("rentals.edit") ? (
                <RentalNotesForm
                  rentalId={rental.id}
                  customerNotes={rental.customer_notes}
                  internalNotes={rental.internal_notes}
                />
              ) : (
                <div className="space-y-4">
                  <Section title="Customer-visible notes">
                    <p className="text-sm">{rental.customer_notes || "—"}</p>
                  </Section>
                  <Section title="Internal notes">
                    <p className="text-sm">{rental.internal_notes || "—"}</p>
                  </Section>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <ReadinessList readiness={readiness} />

          <div className="rounded-lg border bg-background p-4">
            <h2 className="mb-3 text-sm font-semibold">Actions</h2>
            <RentalActions
              rentalId={rental.id}
              status={rental.status}
              approvalStatus={rental.approval_status}
              depositStatus={rental.deposit_status}
              scheduledEndAt={rental.scheduled_end_at}
              allowedTransitions={allowed}
              reasonRequiredFor={reasonRequired}
              can={{
                edit: permissions.has("rentals.edit"),
                approve: permissions.has("rentals.approve"),
                extend: permissions.has("rentals.extend"),
                deposits: permissions.has("deposits.edit"),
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
