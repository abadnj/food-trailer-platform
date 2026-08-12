import type { Metadata } from "next"

import { requirePermission } from "@/lib/auth/permissions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { LeadForm } from "@/components/leads/lead-form"

import { createLead } from "../actions"

export const metadata: Metadata = { title: "New Lead" }

export default async function NewLeadPage() {
  await requirePermission("leads.edit")

  return (
    <>
      <AdminPageHeader
        title="New lead"
        breadcrumb={[{ name: "Leads", href: "/admin/leads" }]}
      />
      <LeadForm
        action={createLead}
        submitLabel="Create lead"
        cancelHref="/admin/leads"
      />
    </>
  )
}
