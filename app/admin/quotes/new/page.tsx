import type { Metadata } from "next"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { AdminPageHeader } from "@/components/admin/admin-page-header"

import { QuoteCreateForm } from "./quote-create-form"

export const metadata: Metadata = { title: "New Quote" }

export default async function NewQuotePage() {
  await requirePermission("quotes.edit")

  const supabase = await createClient()
  const [{ data: customers }, { data: leads }, { data: trailers }] =
    await Promise.all([
      supabase
        .from("customers")
        .select("id, first_name, last_name, company_name")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("leads")
        .select("id, first_name, last_name, company_name")
        .not("status", "in", "(converted,lost)")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("trailers")
        .select("id, name, rental_enabled, sale_enabled")
        .is("deleted_at", null)
        .order("unit_number"),
    ])

  return (
    <>
      <AdminPageHeader
        title="New quote"
        breadcrumb={[{ name: "Quotes", href: "/admin/quotes" }]}
      />
      <QuoteCreateForm
        customers={customers ?? []}
        leads={leads ?? []}
        trailers={trailers ?? []}
      />
    </>
  )
}
