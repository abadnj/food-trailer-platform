import type { Metadata } from "next"
import Link from "next/link"
import { MapPin, Truck } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { formatCurrency } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { PolicyNotice } from "@/components/shared/policy-notice"
import { QuoteCTA } from "@/components/shared/quote-cta"
import { SectionHeading } from "@/components/shared/section-heading"

export const metadata: Metadata = {
  title: "Delivery Areas",
  description:
    "Food trailer delivery zones and pricing: flat-rate metro delivery, per-mile regional delivery, and what each site needs.",
  alternates: { canonical: "/delivery-areas" },
  openGraph: {
    title: "Delivery Areas",
    description: "We deliver, level and set up — you start cooking.",
    url: "/delivery-areas",
  },
}

export default async function DeliveryAreasPage() {
  const supabase = await createClient()

  const [{ data: zones }, { data: locations }] = await Promise.all([
    supabase
      .from("delivery_zones")
      .select("id, name, radius_from, radius_to, flat_fee, per_mile_fee, minimum_fee")
      .eq("is_active", true)
      .order("radius_from"),
    supabase
      .from("locations")
      .select("id, name, city, state, phone")
      .eq("is_active", true)
      .order("name"),
  ])

  /** Customer-facing summary — no internal rate mechanics beyond the fee itself. */
  const priceLabel = (zone: {
    flat_fee: number
    per_mile_fee: number
    minimum_fee: number
  }) => {
    const flat = Number(zone.flat_fee)
    const perMile = Number(zone.per_mile_fee)
    const minimum = Number(zone.minimum_fee)

    if (flat > 0) return `${formatCurrency(flat)} flat rate`
    if (perMile > 0) {
      return minimum > 0
        ? `From ${formatCurrency(minimum)}, calculated by distance`
        : "Calculated by distance"
    }
    return minimum > 0 ? `From ${formatCurrency(minimum)}` : "Quoted per job"
  }

  return (
    <>
      <PageHeader
        eyebrow="Delivery"
        title="Delivery areas"
        description="We deliver, position and set up on site — you start cooking."
      />

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        {locations && locations.length > 0 && (
          <section className="mb-12">
            <SectionHeading
              title="Where we operate from"
              description="Delivery distance is measured from the yard your trailer leaves."
            />
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {locations.map((location) => (
                <Card key={location.id}>
                  <CardContent className="p-5">
                    <p className="flex items-center gap-2 font-medium">
                      <MapPin className="size-4 text-orange-600" aria-hidden />
                      {location.name}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {[location.city, location.state].filter(Boolean).join(", ")}
                    </p>
                    {location.phone && (
                      <a
                        href={`tel:${location.phone.replace(/[^0-9+]/g, "")}`}
                        className="mt-2 inline-block text-sm font-medium text-orange-700 hover:underline"
                      >
                        {location.phone}
                      </a>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionHeading
            title="Delivery zones"
            description="Zones are based on driving distance from our yard, so pricing stays predictable."
          />

          {zones && zones.length > 0 ? (
            <div className="mt-5 overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  Delivery zones by distance and indicative pricing
                </caption>
                <thead className="bg-muted/60 text-left">
                  <tr>
                    <th scope="col" className="p-3 font-medium">
                      Zone
                    </th>
                    <th scope="col" className="p-3 font-medium">
                      Distance from yard
                    </th>
                    <th scope="col" className="p-3 font-medium">
                      Indicative delivery
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {zones.map((zone) => (
                    <tr key={zone.id}>
                      <th scope="row" className="p-3 text-left font-medium">
                        {zone.name}
                      </th>
                      <td className="p-3 text-muted-foreground">
                        {Number(zone.radius_from)}–{Number(zone.radius_to)} miles
                      </td>
                      <td className="p-3">{priceLabel(zone)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              className="mt-5"
              icon={Truck}
              title="Delivery zones are being updated."
              description="Contact us with your address and we'll quote delivery directly."
              action={
                <Button asChild>
                  <Link href="/quote">Request a delivery quote</Link>
                </Button>
              }
            />
          )}

          <p className="mt-4 text-sm text-muted-foreground">
            Figures shown are indicative and cover the round trip, including
            collection at the end of your rental. Your written quote confirms the
            exact delivery charge for your address and dates.
          </p>

          <PolicyNotice className="mt-4">
            Same-day and out-of-hours delivery surcharges, rescheduling windows
            and waiting-time charges are set by company policy and should be
            reviewed before launch.
          </PolicyNotice>
        </section>

        <section className="mt-12">
          <SectionHeading
            title="What your site needs"
            description="A few minutes of checking here saves an hour on delivery day."
          />
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              "Level, stable ground for the trailer to sit on",
              "Clear access for a full-size truck and trailer, including room to turn",
              "Someone on site to receive the operational walkthrough",
              "Confirmed power source, or a generator arranged in advance",
              "Any gate codes, permits or venue restrictions shared ahead of time",
              "Overhead clearance checked for low branches, wires and awnings",
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 rounded-lg border bg-muted/30 p-4 text-sm"
              >
                <Truck
                  className="mt-0.5 size-4 shrink-0 text-orange-600"
                  aria-hidden
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-12 rounded-lg border bg-muted/40 p-6">
          <h2 className="font-semibold">Outside our published zones?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We regularly deliver beyond the listed zones. Send us the address and
            dates and we&apos;ll price it out.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/quote">Request Delivery Quote</Link>
          </Button>
        </div>
      </div>

      <QuoteCTA
        title="Need it delivered?"
        description="Include your delivery address in a quote request and we'll confirm the zone and total."
        primaryLabel="Request Delivery Quote"
        secondaryLabel="Browse Trailers"
        secondaryHref="/rentals"
      />
    </>
  )
}
