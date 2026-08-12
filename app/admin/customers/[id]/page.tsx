import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pencil } from "lucide-react"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = { title: "Customer" }

function DetailRow({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value || "—"}</dd>
    </div>
  )
}

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("customers.view")
  const { permissions } = await getCurrentUser()
  const { id } = await params

  const supabase = await createClient()
  const { data: customer } = await supabase
    .from("customers")
    .select("*, customer_addresses(*), customer_contacts(*)")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()

  if (!customer) notFound()

  const [{ data: quotes }, { data: activity }] = await Promise.all([
    permissions.has("quotes.view")
      ? supabase
          .from("quotes")
          .select("id, quote_number, quote_type, status, total, created_at")
          .eq("customer_id", id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
    supabase
      .from("activity_logs")
      .select("id, activity_type, description, created_at")
      .eq("entity_type", "customer")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
  ])

  const name = customerDisplayName(customer)

  return (
    <>
      <AdminPageHeader
        title={name}
        description={`${formatEnumLabel(customer.customer_type)} · Added ${formatDate(customer.created_at)}`}
        breadcrumb={[{ name: "Customers", href: "/admin/customers" }]}
        actions={
          permissions.has("customers.edit") && (
            <Button asChild>
              <Link href={`/admin/customers/${id}/edit`}>
                <Pencil className="mr-1 size-4" aria-hidden />
                Edit
              </Link>
            </Button>
          )
        }
      />

      <Tabs defaultValue="overview">
        <TabsList className="mb-4 flex w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="addresses">Addresses</TabsTrigger>
          {permissions.has("quotes.view") && (
            <TabsTrigger value="quotes">Quotes</TabsTrigger>
          )}
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="integrations">Integration Info</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Details</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  <DetailRow label="Status" value={<StatusBadge status={customer.status} />} />
                  <DetailRow label="Type" value={formatEnumLabel(customer.customer_type)} />
                  <DetailRow label="Email" value={customer.email} />
                  <DetailRow label="Phone" value={customer.phone} />
                  <DetailRow label="Secondary phone" value={customer.secondary_phone} />
                  <DetailRow
                    label="Preferred contact"
                    value={formatEnumLabel(customer.preferred_contact_method)}
                  />
                  <DetailRow label="Source" value={customer.source} />
                  <DetailRow label="Portal account" value={customer.auth_user_id ? "Linked" : "Not linked"} />
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Internal notes</CardTitle>
              </CardHeader>
              <CardContent>
                {customer.internal_notes ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">
                    {customer.internal_notes}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No internal notes yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {customer.customer_contacts && customer.customer_contacts.length > 0 && (
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">Contacts</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {customer.customer_contacts.map((contact) => (
                      <li key={contact.id} className="flex flex-wrap justify-between gap-2 py-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="text-sm font-medium">
                            {[contact.first_name, contact.last_name].filter(Boolean).join(" ")}
                            {contact.is_primary && (
                              <span className="ml-2 text-xs text-muted-foreground">Primary</span>
                            )}
                          </p>
                          {contact.title && (
                            <p className="text-xs text-muted-foreground">{contact.title}</p>
                          )}
                        </div>
                        <div className="text-right text-sm text-muted-foreground">
                          {contact.email && <p>{contact.email}</p>}
                          {contact.phone && <p>{contact.phone}</p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="addresses">
          {customer.customer_addresses && customer.customer_addresses.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {customer.customer_addresses.map((address) => (
                <Card key={address.id}>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {address.label ?? formatEnumLabel(address.address_type)}
                      {address.is_primary && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          Primary
                        </span>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <address className="text-sm not-italic leading-relaxed text-muted-foreground">
                      {address.address_line_1}
                      {address.address_line_2 && (
                        <>
                          <br />
                          {address.address_line_2}
                        </>
                      )}
                      <br />
                      {[address.city, address.state, address.postal_code]
                        .filter(Boolean)
                        .join(", ")}
                    </address>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No addresses on file."
              description="Addresses added to this customer will appear here."
            />
          )}
        </TabsContent>

        {permissions.has("quotes.view") && (
          <TabsContent value="quotes">
            {quotes && quotes.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <table className="w-full text-sm">
                  <thead className="bg-muted/60 text-left">
                    <tr>
                      <th className="p-3 font-medium">Quote</th>
                      <th className="p-3 font-medium">Type</th>
                      <th className="p-3 font-medium">Status</th>
                      <th className="p-3 font-medium">Total</th>
                      <th className="p-3 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {quotes.map((quote) => (
                      <tr key={quote.id}>
                        <td className="p-3">
                          <Link
                            href={`/admin/quotes/${quote.id}`}
                            className="font-medium hover:underline"
                          >
                            {quote.quote_number}
                          </Link>
                        </td>
                        <td className="p-3">{formatEnumLabel(quote.quote_type)}</td>
                        <td className="p-3">
                          <StatusBadge status={quote.status} />
                        </td>
                        <td className="p-3">{formatCurrency(Number(quote.total))}</td>
                        <td className="p-3 text-muted-foreground">
                          {formatDate(quote.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No quotes for this customer yet."
                description="Quotes created for this customer will appear here."
              />
            )}
          </TabsContent>
        )}

        <TabsContent value="activity">
          {activity && activity.length > 0 ? (
            <Card>
              <CardContent className="pt-6">
                <ol className="space-y-4">
                  {activity.map((entry) => (
                    <li key={entry.id} className="flex gap-3">
                      <div className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-500" aria-hidden />
                      <div>
                        <p className="text-sm">{entry.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(entry.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              title="No activity recorded yet."
              description="Changes to this customer will be logged here."
            />
          )}
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">External system IDs</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow label="Zoho contact ID" value={customer.zoho_contact_id} />
                <DetailRow label="Zoho account ID" value={customer.zoho_account_id} />
                <DetailRow label="Zoho Books customer ID" value={customer.zoho_books_customer_id} />
                <DetailRow label="Stripe customer ID" value={customer.stripe_customer_id} />
                <DetailRow label="Quo contact ID" value={customer.quo_contact_id} />
                <DetailRow label="Meta lead ID" value={customer.meta_lead_id} />
                <DetailRow label="Sync status" value={formatEnumLabel(customer.sync_status)} />
                <DetailRow label="Last synced" value={formatDateTime(customer.last_synced_at)} />
              </dl>
              <p className="mt-4 text-xs text-muted-foreground">
                Integrations are not connected in Phase 1. These fields are
                populated once syncing is enabled.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
