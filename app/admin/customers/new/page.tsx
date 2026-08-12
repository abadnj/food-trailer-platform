import type { Metadata } from "next"

import { requirePermission } from "@/lib/auth/permissions"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { CustomerForm } from "@/components/customers/customer-form"

import { createCustomer } from "../actions"

export const metadata: Metadata = { title: "New Customer" }

export default async function NewCustomerPage() {
  await requirePermission("customers.create")

  return (
    <>
      <AdminPageHeader
        title="New customer"
        breadcrumb={[{ name: "Customers", href: "/admin/customers" }]}
      />
      <CustomerForm
        action={createCustomer}
        submitLabel="Create customer"
        cancelHref="/admin/customers"
      />
    </>
  )
}
