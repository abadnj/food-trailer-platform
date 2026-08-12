import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Archive, Mail, Pencil, Phone } from "lucide-react"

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
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ActivityTimeline } from "@/components/admin/activity-timeline"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { StatusBadge } from "@/components/admin/status-badge"
import { AddressManager } from "@/components/customers/address-manager"
import { ContactManager } from "@/components/customers/contact-manager"
import { EmptyState } from "@/components/shared/empty-state"

import {
  addCustomerAddress,
  addCustomerContact,
  archiveCustomer,
  removeCustomerAddress,
  removeCustomerContact,
  setPrimaryCustomerAddress,
  updateCustomerAddress,
  updateCustomerContact,
} from "../relations-actions"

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

  const canEdit = permissions.has("customers.edit")
  const canViewQuotes = permissions.has("quotes.view")
  // Integration identifiers are operational plumbing, not general staff data.
  const canViewIntegrations = permissions.has("settings.view")

  const [{ data: quotes }, activity] = await Promise.all([
    canViewQuotes
      ? supabase
          .from("quotes")
          .select("id, quote_number, quote_type, status, total, created_at")
          .eq("customer_id", id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
    getActivityTimeline("customer", id),
  ])

  const name = customerDisplayName(customer)
  const isBusiness = customer.customer_type === "business"

  return (
    <>
      <AdminPageHeader
        title={name}
        description={`${formatEnumLabel(customer.customer_type)} · Added ${formatDate(customer.created_at)}`}
        breadcrumb={[{ name: "Customers", href: "/admin/customers" }]}
        actions={
          canEdit && (
            <>
              {customer.status !== "archived" && (
                <ConfirmAction
                  action={archiveCustomer.bind(null, id)}
                  title="Archive this customer?"
                  description="The record is kept and stays linked to its quotes and history — it's just marked archived and filtered out of the default list. Nothing is deleted."
                  confirmLabel="Archive customer"
                  triggerIcon={<Archive className="mr-1 size-4" aria-hidden />}
                  triggerLabel="Archive"
                  size="default"
                />
              )}
              <Button asChild>
                <Link href={`/admin/customers/${id}/edit`}>
                  <Pencil className="mr-1 size-4" aria-hidden />
                  Edit
                </Link>
              </Button>
            </>
          )
        }
      />

      {/* Header summary: status and the two things staff reach for most. */}
      <div className="mb-6 flex flex-wrap items-center gap-3 text-sm">
        <StatusBadge status={customer.status} />
        <span className="text-muted-foreground">
          {formatEnumLabel(customer.customer_type)}
        </span>
        {customer.phone && (
          <a
            href={`tel:${customer.phone.replace(/[^0-9+]/g, "")}`}
            className="flex items-center gap-1.5 font-medium hover:underline"
          >
            <Phone className="size-3.5 text-orange-600" aria-hidden />
            {customer.phone}
          </a>
        )}
        {customer.email && (
          <a
            href={`mailto:${customer.email}`}
            className="flex items-center gap-1.5 font-medium hover:underline"
          >
            <Mail className="size-3.5 text-orange-600" aria-hidden />
            {customer.email}
          </a>
        )}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-4 flex w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="addresses">
            Addresses
            {customer.customer_addresses.length > 0 && (
              <span className="ml-1 text-muted-foreground">
                ({customer.customer_addresses.length})
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="contacts">
            Contacts
            {customer.customer_contacts.length > 0 && (
              <span className="ml-1 text-muted-foreground">
                ({customer.customer_contacts.length})
              </span>
            )}
          </TabsTrigger>
          {canViewQuotes && <TabsTrigger value="quotes">Quotes</TabsTrigger>}
          <TabsTrigger value="activity">Activity</TabsTrigger>
          {canViewIntegrations && (
            <TabsTrigger value="integrations">Integration Info</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Customer information</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  <DetailRow
                    label="Status"
                    value={<StatusBadge status={customer.status} />}
                  />
                  <DetailRow
                    label="Type"
                    value={formatEnumLabel(customer.customer_type)}
                  />
                  <DetailRow label="Company" value={customer.company_name} />
                  <DetailRow label="Email" value={customer.email} />
                  <DetailRow label="Phone" value={customer.phone} />
                  <DetailRow
                    label="Secondary phone"
                    value={customer.secondary_phone}
                  />
                  <DetailRow
                    label="Preferred contact"
                    value={formatEnumLabel(customer.preferred_contact_method)}
                  />
                  <DetailRow
                    label="Preferred language"
                    value={customer.preferred_language}
                  />
                  <DetailRow label="Source" value={customer.source} />
                  <DetailRow
                    label="Lead source"
                    value={formatEnumLabel(customer.lead_source)}
                  />
                  <DetailRow
                    label="Portal account"
                    value={customer.auth_user_id ? "Linked" : "Not linked"}
                  />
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
                    No internal notes yet. These are never shown to the customer.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="addresses">
          <AddressManager
            addresses={customer.customer_addresses}
            addAction={addCustomerAddress.bind(null, id)}
            updateAction={(addressId) =>
              updateCustomerAddress.bind(null, id, addressId)
            }
            setPrimaryAction={(addressId) =>
              setPrimaryCustomerAddress.bind(null, id, addressId)
            }
            removeAction={(addressId) =>
              removeCustomerAddress.bind(null, id, addressId)
            }
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="contacts">
          <ContactManager
            contacts={customer.customer_contacts}
            isBusiness={isBusiness}
            addAction={addCustomerContact.bind(null, id)}
            updateAction={(contactId) =>
              updateCustomerContact.bind(null, id, contactId)
            }
            removeAction={(contactId) =>
              removeCustomerContact.bind(null, id, contactId)
            }
            canEdit={canEdit}
          />
        </TabsContent>

        {canViewQuotes && (
          <TabsContent value="quotes">
            {quotes && quotes.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border bg-background">
                <table className="w-full text-sm">
                  <caption className="sr-only">Quotes for {name}</caption>
                  <thead className="bg-muted/60 text-left">
                    <tr>
                      <th scope="col" className="p-3 font-medium">Quote</th>
                      <th scope="col" className="p-3 font-medium">Type</th>
                      <th scope="col" className="p-3 font-medium">Status</th>
                      <th scope="col" className="p-3 font-medium">Total</th>
                      <th scope="col" className="p-3 font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {quotes.map((quote) => (
                      <tr key={quote.id}>
                        <th scope="row" className="p-3 text-left">
                          <Link
                            href={`/admin/quotes/${quote.id}`}
                            className="font-medium hover:underline"
                          >
                            {quote.quote_number}
                          </Link>
                        </th>
                        <td className="p-3">
                          {formatEnumLabel(quote.quote_type)}
                        </td>
                        <td className="p-3">
                          <StatusBadge status={quote.status} />
                        </td>
                        <td className="p-3">
                          {formatCurrency(Number(quote.total))}
                        </td>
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
                action={
                  permissions.has("quotes.edit") && (
                    <Button asChild>
                      <Link href={`/admin/quotes/new?customer=${id}`}>
                        Create a quote
                      </Link>
                    </Button>
                  )
                }
              />
            )}
          </TabsContent>
        )}

        <TabsContent value="activity">
          <Card>
            <CardContent className="pt-6">
              <ActivityTimeline
                entries={activity}
                emptyDescription="Edits, address changes and status updates for this customer are logged here."
              />
            </CardContent>
          </Card>
        </TabsContent>

        {canViewIntegrations && (
          <TabsContent value="integrations">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">External system IDs</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  <DetailRow label="Zoho contact" value={customer.zoho_contact_id} />
                  <DetailRow label="Zoho account" value={customer.zoho_account_id} />
                  <DetailRow
                    label="Zoho Books customer"
                    value={customer.zoho_books_customer_id}
                  />
                  <DetailRow label="Stripe customer" value={customer.stripe_customer_id} />
                  <DetailRow label="Quo contact" value={customer.quo_contact_id} />
                  <DetailRow label="Meta lead" value={customer.meta_lead_id} />
                  <DetailRow
                    label="Sync status"
                    value={formatEnumLabel(customer.sync_status)}
                  />
                  <DetailRow
                    label="Last synced"
                    value={
                      customer.last_synced_at
                        ? formatDateTime(customer.last_synced_at)
                        : "Never"
                    }
                  />
                  <DetailRow
                    label="Last sync error"
                    value={customer.last_sync_error}
                  />
                </dl>
                <p className="mt-4 text-xs text-muted-foreground">
                  Identifiers only. Integrations are not connected in Phase 1,
                  and API credentials are never stored in the database.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </>
  )
}
