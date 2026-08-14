import type { Metadata } from "next"

import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { getAccessibleReservation } from "@/lib/reservations/access"
import { CustomerStep } from "@/components/reservations/customer-step"

export const metadata: Metadata = { title: "Your details" }

export default async function CustomerStepPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const reservation = await getAccessibleReservation()
  if (!reservation) return null

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let customer = null
  if (reservation.customer_id) {
    const admin = createAdminClient()
    const { data } = await admin
      .from("customers")
      .select(
        "first_name, last_name, company_name, email, phone, preferred_contact_method"
      )
      .eq("id", reservation.customer_id)
      .maybeSingle()
    customer = data
  }

  return (
    <CustomerStep
      authenticated={user !== null}
      linked={reservation.customer_id !== null}
      customer={customer}
      returnTo={`/reserve/${slug}/customer`}
      nextHref={`/reserve/${slug}/documents`}
    />
  )
}
