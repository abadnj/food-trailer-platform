import type { Metadata } from "next"

import { createAdminClient } from "@/lib/supabase/admin"
import { requirePortalCustomer } from "@/lib/db/portal"
import { EmptyState } from "@/components/shared/empty-state"
import { PortalProfileForm } from "@/components/portal/profile-form"

export const metadata: Metadata = { title: "Your Profile" }

export default async function PortalProfilePage() {
  const { customerId, email } = await requirePortalCustomer()

  if (!customerId) {
    return (
      <>
        <Header />
        <EmptyState
          title="Nothing to edit yet."
          description="Your details are created when you make your first reservation."
        />
      </>
    )
  }

  const admin = createAdminClient()
  const { data: customer } = await admin
    .from("customers")
    .select(
      "first_name, last_name, company_name, email, phone, secondary_phone, preferred_contact_method, customer_type"
    )
    .eq("id", customerId)
    .maybeSingle()

  return (
    <>
      <Header />
      <PortalProfileForm
        customer={{
          first_name: customer?.first_name ?? null,
          last_name: customer?.last_name ?? null,
          company_name: customer?.company_name ?? null,
          email: customer?.email ?? email,
          phone: customer?.phone ?? null,
          secondary_phone: customer?.secondary_phone ?? null,
          preferred_contact_method: customer?.preferred_contact_method ?? null,
        }}
      />
    </>
  )
}

function Header() {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">Your profile</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        How we reach you about collections, deliveries and paperwork.
      </p>
    </div>
  )
}
