import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { customerDisplayName } from "@/lib/utils/format"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CustomerForm } from "@/components/customers/customer-form"

import { updateCustomer } from "../../actions"

export const metadata: Metadata = { title: "Edit Customer" }

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("customers.edit")
  const { id } = await params

  const supabase = await createClient()
  const { data: customer } = await supabase
    .from("customers")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()

  if (!customer) notFound()

  const action = updateCustomer.bind(null, id)

  return (
    <>
      <AdminPageHeader
        title={`Edit ${customerDisplayName(customer)}`}
        breadcrumb={[
          { name: "Customers", href: "/admin/customers" },
          { name: customerDisplayName(customer), href: `/admin/customers/${id}` },
        ]}
      />
      <CustomerForm
        action={action}
        defaults={customer}
        submitLabel="Save changes"
        cancelHref={`/admin/customers/${id}`}
      />
    </>
  )
}
