import type { Metadata } from "next"

import { createAdminClient } from "@/lib/supabase/admin"
import { getAccessibleReservation } from "@/lib/reservations/access"
import { DeliveryForm } from "@/components/reservations/delivery-form"

export const metadata: Metadata = { title: "Delivery or pickup" }

export default async function DeliveryStepPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const reservation = await getAccessibleReservation()

  // The layout already blocks the no-reservation and expired cases; this guard
  // exists so the page is safe on its own rather than trusting layout ordering.
  if (!reservation) return null

  const admin = createAdminClient()

  const [{ data: location }, { data: addresses }] = await Promise.all([
    admin
      .from("locations")
      .select("name, address_line_1, city, state, postal_code")
      .eq("id", reservation.location_id)
      .maybeSingle(),
    reservation.customer_id
      ? admin
          .from("customer_addresses")
          .select("id, label, address_line_1, city, state, postal_code")
          .eq("customer_id", reservation.customer_id)
          .order("is_primary", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
  ])

  return (
    <section>
      <h2 className="text-lg font-semibold">Delivery or pickup</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Pickup is free. Delivery is priced from our published zones based on
        distance.
      </p>

      <div className="mt-6">
        <DeliveryForm
          reservationId={reservation.id}
          fulfillment={reservation.pickup_or_delivery}
          deliveryMiles={
            reservation.delivery_miles === null
              ? null
              : Number(reservation.delivery_miles)
          }
          addressId={reservation.delivery_address_id}
          addresses={addresses ?? []}
          pickupLocation={location ?? null}
          nextHref={`/reserve/${slug}/customer`}
        />
      </div>
    </section>
  )
}
