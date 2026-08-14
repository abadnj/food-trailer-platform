import "server-only"

import { redirect } from "next/navigation"

import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

/**
 * Portal identity resolution.
 *
 * Every portal page starts here, so the ownership boundary is defined once. The
 * returned customer id is the ONLY id portal queries may filter on — taking one
 * from a URL or a form would be the whole vulnerability.
 *
 * Deliberately does not create a customer record: browsing your own portal should
 * not manufacture a CRM record for someone who has never transacted. Pages handle
 * the "no customer yet" case with an empty state.
 */
export async function requirePortalCustomer(): Promise<{
  userId: string
  email: string | null
  customerId: string | null
}> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login?redirect=/portal")
  }

  const admin = createAdminClient()
  const { data: customer } = await admin
    .from("customers")
    .select("id")
    .eq("auth_user_id", user.id)
    .is("deleted_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle()

  return {
    userId: user.id,
    email: user.email ?? null,
    customerId: customer?.id ?? null,
  }
}

/**
 * Loads one reservation for a customer, or null.
 *
 * The customer id is applied as a filter rather than checked afterwards, so a
 * reservation belonging to someone else simply does not match — there is no code
 * path where the wrong row is fetched and then rejected.
 */
export async function loadOwnedReservation(
  reservationId: string,
  customerId: string
) {
  const admin = createAdminClient()
  const { data } = await admin
    .from("reservations")
    .select(
      "*, trailers(id, name, slug, unit_number), locations(name, address_line_1, city, state, postal_code), customer_addresses(address_line_1, address_line_2, city, state, postal_code)"
    )
    .eq("id", reservationId)
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .maybeSingle()

  return data
}

export async function loadOwnedRental(rentalId: string, customerId: string) {
  const admin = createAdminClient()
  const { data } = await admin
    .from("rentals")
    .select(
      // rentals has two foreign keys to locations (location_id and
      // pickup_location_id), so the embed must name which one it means.
      "*, trailers(id, name, slug, unit_number), locations!rentals_location_id_fkey(name, address_line_1, city, state, postal_code), customer_addresses(address_line_1, address_line_2, city, state, postal_code)"
    )
    .eq("id", rentalId)
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .maybeSingle()

  return data
}
