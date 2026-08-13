import type { Metadata } from "next"

import { createAdminClient } from "@/lib/supabase/admin"
import { requirePortalCustomer } from "@/lib/db/portal"
import { EmptyState } from "@/components/shared/empty-state"
import { PortalAddressManager } from "@/components/portal/address-manager"

export const metadata: Metadata = { title: "Your Addresses" }

export default async function PortalAddressesPage() {
  const { customerId } = await requirePortalCustomer()

  if (!customerId) {
    return (
      <>
        <Header />
        <EmptyState
          title="No addresses yet."
          description="You can add a delivery address when you make your first reservation."
        />
      </>
    )
  }

  const admin = createAdminClient()
  const { data: addresses } = await admin
    .from("customer_addresses")
    .select(
      "id, label, address_type, address_line_1, address_line_2, city, state, postal_code, is_primary"
    )
    .eq("customer_id", customerId)
    .order("is_primary", { ascending: false })
    .order("created_at")

  return (
    <>
      <Header />
      <PortalAddressManager addresses={addresses ?? []} />
    </>
  )
}

function Header() {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">Your addresses</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Saved addresses make delivery quicker to arrange next time.
      </p>
    </div>
  )
}
