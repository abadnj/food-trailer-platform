import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { customerDisplayName } from "@/lib/utils/format"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { LeadForm } from "@/components/leads/lead-form"

import { updateLead } from "../../actions"

export const metadata: Metadata = { title: "Edit Lead" }

export default async function EditLeadPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("leads.edit")
  const { id } = await params

  const supabase = await createClient()
  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .maybeSingle()

  if (!lead) notFound()

  const action = updateLead.bind(null, id)

  return (
    <>
      <AdminPageHeader
        title={`Edit ${customerDisplayName(lead)}`}
        breadcrumb={[
          { name: "Leads", href: "/admin/leads" },
          { name: customerDisplayName(lead), href: `/admin/leads/${id}` },
        ]}
      />
      <LeadForm
        action={action}
        defaults={lead}
        submitLabel="Save changes"
        cancelHref={`/admin/leads/${id}`}
      />
    </>
  )
}
