import type { Metadata } from "next"
import Link from "next/link"

import { createClient } from "@/lib/supabase/server"
import { formatCurrency } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "Delivery Areas",
  description:
    "Food trailer delivery zones and pricing: flat-rate metro delivery and per-mile regional delivery.",
}

export default async function DeliveryAreasPage() {
  const supabase = await createClient()
  const { data: zones } = await supabase
    .from("delivery_zones")
    .select("*")
    .eq("is_active", true)
    .order("radius_from")

  return (
    <>
      <PageHeader
        eyebrow="Delivery"
        title="Delivery areas & pricing"
        description="We deliver, level and set up — you start cooking."
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="leading-relaxed text-muted-foreground">
          Delivery pricing is zone-based on driving distance from our yard.
          Every delivery includes on-site leveling, hookup walkthrough and a
          scheduled pickup at the end of your rental.
        </p>

        {zones && zones.length > 0 ? (
          <div className="mt-8 overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left">
                <tr>
                  <th className="p-3 font-medium">Zone</th>
                  <th className="p-3 font-medium">Distance</th>
                  <th className="p-3 font-medium">Pricing</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {zones.map((zone) => (
                  <tr key={zone.id}>
                    <td className="p-3 font-medium">{zone.name}</td>
                    <td className="p-3">
                      {Number(zone.radius_from)}–{Number(zone.radius_to)} miles
                    </td>
                    <td className="p-3">
                      {Number(zone.flat_fee) > 0
                        ? `${formatCurrency(Number(zone.flat_fee))} flat`
                        : `${formatCurrency(Number(zone.per_mile_fee))}/mile (min ${formatCurrency(Number(zone.minimum_fee))})`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-8 text-muted-foreground">
            Delivery pricing is being updated — contact us for a delivery quote.
          </p>
        )}

        <div className="mt-8 space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            Deliveries beyond our standard zones are quoted individually —
            include your event address in the quote request and we&apos;ll price it
            out. Round-trip pickup is included in all listed pricing.
          </p>
          <p>
            Site requirements: level ground, vehicle access for a full-size
            truck and trailer, and a person on site to receive the walkthrough.
          </p>
        </div>

        <div className="mt-12 rounded-lg border bg-muted/40 p-6">
          <h2 className="font-semibold">Get an exact delivery price</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Include your delivery address in a quote request and we&apos;ll confirm
            the zone and total.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/quote">Request a quote</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
