import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { getActivityTimeline } from "@/lib/db/activity"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import type { QuoteStatus } from "@/lib/quotes/status"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ActivityTimeline } from "@/components/admin/activity-timeline"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { QuoteItemEditor } from "@/components/quotes/quote-item-editor"
import { QuoteStatusForm } from "@/components/quotes/quote-status-form"
import { QuoteTermsForm } from "@/components/quotes/quote-terms-form"

import { updateQuote } from "../actions"
import {
  addQuoteItem,
  recalculateQuoteTotals,
  removeQuoteItem,
  updateQuoteItem,
  updateQuoteTerms,
} from "../item-actions"

export const metadata: Metadata = { title: "Quote" }

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value ?? "—"}</dd>
    </div>
  )
}

/** Statuses whose commercial terms are settled and shouldn't be edited freely. */
const LOCKED_STATUSES: Record<string, string> = {
  converted:
    "This quote has been converted. Its line items are locked — create a new quote for any changes.",
  accepted:
    "The customer accepted this quote. Move it back to Preparing before changing line items.",
}

export default async function QuoteDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("quotes.view")
  const { permissions } = await getCurrentUser()
  const { id } = await params

  const supabase = await createClient()
  const { data: quote } = await supabase
    .from("quotes")
    .select(
      "*, customers(id, first_name, last_name, company_name, email, phone), leads(id, first_name, last_name, company_name, email, phone), trailers(id, name, unit_number), locations!quotes_location_id_fkey(name), quote_items(*)"
    )
    .eq("id", id)
    .maybeSingle()

  if (!quote) notFound()

  const activity = await getActivityTimeline("quote", id)

  const canEdit = permissions.has("quotes.edit")
  const canViewIntegrations = permissions.has("settings.view")
  const lockReason = LOCKED_STATUSES[quote.status]

  const party = quote.customers ?? quote.leads
  const partyHref = quote.customers
    ? `/admin/customers/${quote.customers.id}`
    : quote.leads
      ? `/admin/leads/${quote.leads.id}`
      : null

  return (
    <>
      <AdminPageHeader
        title={quote.quote_number}
        description={`${formatEnumLabel(quote.quote_type)} quote · Created ${formatDate(quote.created_at)}`}
        breadcrumb={[{ name: "Quotes", href: "/admin/quotes" }]}
      />

      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
        <StatusBadge status={quote.status} />
        <span className="font-semibold">
          {formatCurrency(Number(quote.total))}
        </span>
        {quote.expires_at && (
          <span className="text-muted-foreground">
            Expires {formatDate(quote.expires_at)}
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid min-w-0 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Line items</CardTitle>
            </CardHeader>
            <CardContent>
              <QuoteItemEditor
                items={quote.quote_items}
                locked={Boolean(lockReason)}
                lockReason={lockReason}
                addAction={addQuoteItem.bind(null, id)}
                updateAction={(itemId) => updateQuoteItem.bind(null, id, itemId)}
                removeAction={(itemId) => removeQuoteItem.bind(null, id, itemId)}
                recalculateAction={recalculateQuoteTotals.bind(null, id)}
                canEdit={canEdit}
              />

              <dl className="mt-6 space-y-1.5 border-t pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd>{formatCurrency(Number(quote.subtotal))}</dd>
                </div>
                {Number(quote.discount_total) > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Discounts</dt>
                    <dd>−{formatCurrency(Number(quote.discount_total))}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Fees</dt>
                  <dd>{formatCurrency(Number(quote.fees_total))}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Tax</dt>
                  <dd>{formatCurrency(Number(quote.tax_total))}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Deposit (refundable)
                  </dt>
                  <dd>{formatCurrency(Number(quote.deposit_amount))}</dd>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd>{formatCurrency(Number(quote.total))}</dd>
                </div>
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">
                Totals are calculated on the server from the line items above.
              </p>
            </CardContent>
          </Card>

          {quote.customer_message && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Customer message</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {quote.customer_message}
                </p>
              </CardContent>
            </Card>
          )}

          {canEdit && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Deposit & expiry</CardTitle>
              </CardHeader>
              <CardContent>
                <QuoteTermsForm
                  action={updateQuoteTerms.bind(null, id)}
                  depositAmount={Number(quote.deposit_amount)}
                  expiresAt={quote.expires_at}
                />
              </CardContent>
            </Card>
          )}

          {canEdit && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Status & notes</CardTitle>
              </CardHeader>
              <CardContent>
                <QuoteStatusForm
                  action={updateQuote.bind(null, id)}
                  currentStatus={quote.status as QuoteStatus}
                  internalNotes={quote.internal_notes}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline
                entries={activity}
                emptyDescription="Status changes and line item edits for this quote are logged here."
              />
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow
                  label={quote.customers ? "Customer" : "Lead"}
                  value={
                    party && partyHref ? (
                      <Link href={partyHref} className="hover:underline">
                        {customerDisplayName(party)}
                      </Link>
                    ) : null
                  }
                />
                <DetailRow label="Email" value={party?.email} />
                <DetailRow label="Phone" value={party?.phone} />
                <DetailRow
                  label="Type"
                  value={formatEnumLabel(quote.quote_type)}
                />
                <DetailRow label="Location" value={quote.locations?.name} />
                <DetailRow
                  label="Trailer"
                  value={
                    quote.trailers ? (
                      <Link
                        href={`/admin/trailers/${quote.trailers.id}`}
                        className="hover:underline"
                      >
                        {quote.trailers.name}
                      </Link>
                    ) : null
                  }
                />
                <DetailRow
                  label="Requested dates"
                  value={
                    quote.requested_start_date
                      ? `${formatDate(quote.requested_start_date)} – ${formatDate(quote.requested_end_date)}`
                      : null
                  }
                />
                <DetailRow
                  label="Expires"
                  value={quote.expires_at ? formatDate(quote.expires_at) : null}
                />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow
                  label="Created"
                  value={formatDateTime(quote.created_at)}
                />
                <DetailRow
                  label="Sent"
                  value={quote.sent_at ? formatDateTime(quote.sent_at) : null}
                />
                <DetailRow
                  label="Viewed"
                  value={quote.viewed_at ? formatDateTime(quote.viewed_at) : null}
                />
                <DetailRow
                  label="Accepted"
                  value={
                    quote.accepted_at ? formatDateTime(quote.accepted_at) : null
                  }
                />
                <DetailRow
                  label="Rejected"
                  value={
                    quote.rejected_at ? formatDateTime(quote.rejected_at) : null
                  }
                />
              </dl>
            </CardContent>
          </Card>

          {canViewIntegrations && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">External IDs</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  <DetailRow label="Zoho deal" value={quote.zoho_deal_id} />
                  <DetailRow label="Zoho estimate" value={quote.zoho_estimate_id} />
                  <DetailRow label="Zoho quote" value={quote.zoho_quote_id} />
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                  Populated once Zoho syncing is enabled.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
