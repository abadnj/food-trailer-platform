import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { QuoteStatusForm } from "@/components/quotes/quote-status-form"

import { updateQuote } from "../actions"

export const metadata: Metadata = { title: "Quote" }

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value ?? "—"}</dd>
    </div>
  )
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
      "*, customers(id, first_name, last_name, company_name, email, phone), leads(id, first_name, last_name, company_name, email, phone), trailers(id, name, unit_number), quote_items(*)"
    )
    .eq("id", id)
    .maybeSingle()

  if (!quote) notFound()

  const { data: activity } = await supabase
    .from("activity_logs")
    .select("id, activity_type, description, created_at")
    .eq("entity_type", "quote")
    .eq("entity_id", id)
    .order("created_at", { ascending: false })
    .limit(50)

  const items = [...(quote.quote_items ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  )
  const canEdit = permissions.has("quotes.edit")

  return (
    <>
      <AdminPageHeader
        title={quote.quote_number}
        description={`${formatEnumLabel(quote.quote_type)} quote · Created ${formatDate(quote.created_at)}`}
        breadcrumb={[{ name: "Quotes", href: "/admin/quotes" }]}
      />

      <div className="mb-6">
        <StatusBadge status={quote.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Line items</CardTitle>
            </CardHeader>
            <CardContent>
              {items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left">
                      <tr className="border-b">
                        <th className="pb-2 font-medium">Description</th>
                        <th className="pb-2 text-right font-medium">Qty</th>
                        <th className="pb-2 text-right font-medium">Unit</th>
                        <th className="pb-2 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2">{item.description}</td>
                          <td className="py-2 text-right">{Number(item.quantity)}</td>
                          <td className="py-2 text-right">
                            {formatCurrency(Number(item.unit_price))}
                          </td>
                          <td className="py-2 text-right font-medium">
                            {formatCurrency(Number(item.total))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No line items yet. Custom builds and general inquiries are
                  priced manually.
                </p>
              )}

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
                  <dt className="text-muted-foreground">Deposit</dt>
                  <dd>{formatCurrency(Number(quote.deposit_amount))}</dd>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd>{formatCurrency(Number(quote.total))}</dd>
                </div>
              </dl>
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
                <CardTitle className="text-base">Manage quote</CardTitle>
              </CardHeader>
              <CardContent>
                <QuoteStatusForm
                  action={updateQuote.bind(null, id)}
                  currentStatus={quote.status}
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
              {activity && activity.length > 0 ? (
                <ol className="space-y-4">
                  {activity.map((entry) => (
                    <li key={entry.id} className="flex gap-3">
                      <div
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-500"
                        aria-hidden
                      />
                      <div>
                        <p className="text-sm">{entry.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(entry.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No activity recorded yet.
                </p>
              )}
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
                  label="Customer"
                  value={
                    quote.customers ? (
                      <Link
                        href={`/admin/customers/${quote.customers.id}`}
                        className="hover:underline"
                      >
                        {customerDisplayName(quote.customers)}
                      </Link>
                    ) : null
                  }
                />
                <DetailRow
                  label="Lead"
                  value={
                    quote.leads ? (
                      <Link
                        href={`/admin/leads/${quote.leads.id}`}
                        className="hover:underline"
                      >
                        {customerDisplayName(quote.leads)}
                      </Link>
                    ) : null
                  }
                />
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
                <DetailRow label="Created" value={formatDateTime(quote.created_at)} />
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
                  value={quote.accepted_at ? formatDateTime(quote.accepted_at) : null}
                />
                <DetailRow
                  label="Rejected"
                  value={quote.rejected_at ? formatDateTime(quote.rejected_at) : null}
                />
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
