import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pencil } from "lucide-react"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  customerDisplayName,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"

import { addLeadActivity, convertLead } from "../actions"
import { ConvertLeadButton } from "@/components/leads/convert-lead-button"
import { LeadActivityForm } from "@/components/leads/lead-activity-form"

export const metadata: Metadata = { title: "Lead" }

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value || "—"}</dd>
    </div>
  )
}

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("leads.view")
  const { permissions } = await getCurrentUser()
  const { id } = await params

  const supabase = await createClient()
  const { data: lead } = await supabase
    .from("leads")
    .select("*, customers(id, first_name, last_name, company_name)")
    .eq("id", id)
    .maybeSingle()

  if (!lead) notFound()

  const { data: activities } = await supabase
    .from("lead_activities")
    .select("id, activity_type, notes, created_at")
    .eq("lead_id", id)
    .order("created_at", { ascending: false })

  const canEdit = permissions.has("leads.edit")
  const canConvert = canEdit && permissions.has("customers.create")
  // External sync identifiers are operational plumbing, not general staff data.
  const canViewIntegrations = permissions.has("settings.view")
  const name = customerDisplayName(lead)

  return (
    <>
      <AdminPageHeader
        title={name}
        description={`${formatEnumLabel(lead.lead_type)} lead · Received ${formatDate(lead.created_at)}`}
        breadcrumb={[{ name: "Leads", href: "/admin/leads" }]}
        actions={
          canEdit && (
            <Button variant="outline" asChild>
              <Link href={`/admin/leads/${id}/edit`}>
                <Pencil className="mr-1 size-4" aria-hidden />
                Edit
              </Link>
            </Button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Lead details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow label="Status" value={<StatusBadge status={lead.status} />} />
                <DetailRow label="Type" value={formatEnumLabel(lead.lead_type)} />
                <DetailRow label="Source" value={formatEnumLabel(lead.lead_source)} />
                <DetailRow label="Email" value={lead.email} />
                <DetailRow label="Phone" value={lead.phone} />
                <DetailRow label="Company" value={lead.company_name} />
                <DetailRow
                  label="Customer"
                  value={
                    lead.customers ? (
                      <Link
                        href={`/admin/customers/${lead.customers.id}`}
                        className="hover:underline"
                      >
                        {customerDisplayName(lead.customers)}
                      </Link>
                    ) : (
                      "Not converted"
                    )
                  }
                />
              </dl>
            </CardContent>
          </Card>

          {lead.message && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Their message</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {lead.message}
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Activity</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-6">
              {canEdit && (
                <LeadActivityForm action={addLeadActivity.bind(null, id)} />
              )}
              {activities && activities.length > 0 ? (
                <ol className="space-y-4 border-t pt-4">
                  {activities.map((entry) => (
                    <li key={entry.id} className="flex gap-3">
                      <div
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-500"
                        aria-hidden
                      />
                      <div>
                        <p className="text-sm">
                          <span className="font-medium">
                            {formatEnumLabel(entry.activity_type)}
                          </span>
                          {entry.notes ? ` — ${entry.notes}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(entry.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="border-t pt-4 text-sm text-muted-foreground">
                  No activity recorded yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          {canConvert && lead.status !== "converted" && !lead.customer_id && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Convert</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-sm text-muted-foreground">
                  Turn this lead into a customer record you can quote and rent
                  to.
                </p>
                <ConvertLeadButton
                  action={(choice) => convertLead(id, choice)}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Marketing attribution</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow
                  label="Source"
                  value={formatEnumLabel(lead.lead_source)}
                />
                <DetailRow label="Campaign" value={lead.campaign} />
                <DetailRow label="Medium" value={lead.medium} />
                <DetailRow label="Content" value={lead.content} />
                <DetailRow label="Term" value={lead.term} />
                <DetailRow label="Landing page" value={lead.landing_page} />
                <DetailRow label="Referrer" value={lead.referral_url} />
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
                  <DetailRow label="Zoho lead" value={lead.zoho_lead_id} />
                  <DetailRow label="Meta lead" value={lead.meta_lead_id} />
                  <DetailRow
                    label="Sync status"
                    value={formatEnumLabel(lead.sync_status)}
                  />
                  <DetailRow
                    label="Last synced"
                    value={
                      lead.last_synced_at
                        ? formatDateTime(lead.last_synced_at)
                        : "Never"
                    }
                  />
                  <DetailRow
                    label="Last sync error"
                    value={lead.last_sync_error}
                  />
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">
                  Populated once Zoho and Meta syncing are enabled.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
