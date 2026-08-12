import Link from "next/link"
import {
  ArrowRight,
  CalendarCheck,
  Factory,
  Handshake,
  KeyRound,
  MapPin,
  ShieldCheck,
  Truck,
  UtensilsCrossed,
  Wrench,
} from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { TrailerCard } from "@/components/trailers/trailer-card"
import type { TrailerWithRelations } from "@/types/domain"

export default async function HomePage() {
  const supabase = await createClient()
  const company = await getCompanyInfo()

  const [{ data: featuredRentals }, { data: featuredSales }] = await Promise.all([
    supabase
      .from("trailers")
      .select("*, trailer_categories(id, name, slug), trailer_photos(*)")
      .eq("website_visible", true)
      .eq("rental_enabled", true)
      .is("deleted_at", null)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
    supabase
      .from("trailers")
      .select("*, trailer_categories(id, name, slug), trailer_photos(*)")
      .eq("website_visible", true)
      .eq("sale_enabled", true)
      .is("deleted_at", null)
      .order("featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(3),
  ])

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-stone-950 text-stone-50">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 50%, rgba(234,88,12,0.5), transparent 45%), radial-gradient(circle at 80% 20%, rgba(234,179,8,0.3), transparent 40%)",
          }}
          aria-hidden
        />
        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-orange-400">
            Food trailer rentals · sales · manufacturing
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl">
            Rent. Buy. Build.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-stone-300">
            Fully equipped, health-inspection-ready food trailers — rent one for
            your next event, buy one to launch your business, or let our shop
            build your dream kitchen from the frame up.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Button size="lg" asChild>
              <Link href="/rentals">
                Rent a Trailer <ArrowRight className="ml-1 size-4" aria-hidden />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 bg-transparent text-stone-100 hover:bg-stone-800 hover:text-stone-50"
              asChild
            >
              <Link href="/sales">Buy a Trailer</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 bg-transparent text-stone-100 hover:bg-stone-800 hover:text-stone-50"
              asChild
            >
              <Link href="/custom-builds">Build a Custom Trailer</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Service cards */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: KeyRound,
              title: "Trailer Rentals",
              description:
                "Daily, weekly and monthly rentals of fully equipped kitchens. Delivery available.",
              href: "/rentals",
              cta: "Browse rentals",
            },
            {
              icon: Handshake,
              title: "Trailers for Sale",
              description:
                "Turnkey trailers ready to operate — inspected, serviced and priced to move.",
              href: "/sales",
              cta: "See trailers for sale",
            },
            {
              icon: Factory,
              title: "Custom Manufacturing",
              description:
                "Design and build your trailer exactly how your menu needs it, from the frame up.",
              href: "/custom-builds",
              cta: "Start a custom build",
            },
          ].map((service) => (
            <Card key={service.title} className="relative">
              <CardContent className="p-6">
                <service.icon className="size-8 text-orange-600" aria-hidden />
                <h2 className="mt-4 text-lg font-semibold">{service.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {service.description}
                </p>
                <Link
                  href={service.href}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-orange-700 hover:underline"
                >
                  {service.cta} <ArrowRight className="size-3.5" aria-hidden />
                  <span className="absolute inset-0" aria-hidden />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Featured rentals */}
      <section className="bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Featured rental trailers
              </h2>
              <p className="mt-2 text-muted-foreground">
                Ready to cook. Reserve yours today.
              </p>
            </div>
            <Button variant="outline" asChild className="hidden sm:inline-flex">
              <Link href="/rentals">View all rentals</Link>
            </Button>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(featuredRentals as TrailerWithRelations[] | null)?.map((trailer) => (
              <TrailerCard key={trailer.id} trailer={trailer} mode="rental" />
            ))}
            {(!featuredRentals || featuredRentals.length === 0) && (
              <p className="text-muted-foreground">
                Rental trailers are being added — check back soon.
              </p>
            )}
          </div>
          <Button variant="outline" asChild className="mt-6 w-full sm:hidden">
            <Link href="/rentals">View all rentals</Link>
          </Button>
        </div>
      </section>

      {/* Featured sales */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Trailers for sale
            </h2>
            <p className="mt-2 text-muted-foreground">
              Turnkey rigs, inspected and ready to operate.
            </p>
          </div>
          <Button variant="outline" asChild className="hidden sm:inline-flex">
            <Link href="/sales">View all for sale</Link>
          </Button>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {(featuredSales as TrailerWithRelations[] | null)?.map((trailer) => (
            <TrailerCard key={trailer.id} trailer={trailer} mode="sale" />
          ))}
          {(!featuredSales || featuredSales.length === 0) && (
            <p className="text-muted-foreground">
              Sale inventory is being added — check back soon.
            </p>
          )}
        </div>
        <Button variant="outline" asChild className="mt-6 w-full sm:hidden">
          <Link href="/sales">View all for sale</Link>
        </Button>
      </section>

      {/* How rentals work */}
      <section className="bg-stone-950 text-stone-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            How rentals work
          </h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: UtensilsCrossed,
                title: "1. Pick your trailer",
                description:
                  "Browse the fleet and choose the kitchen that fits your menu and volume.",
              },
              {
                icon: CalendarCheck,
                title: "2. Check availability",
                description:
                  "Select your dates and request a quote — we confirm within one business day.",
              },
              {
                icon: ShieldCheck,
                title: "3. Sign & insure",
                description:
                  "Simple rental agreement, proof of insurance, and a refundable deposit.",
              },
              {
                icon: Truck,
                title: "4. Pick up or delivery",
                description:
                  "Tow it yourself or have us deliver, level and set up on site.",
              },
            ].map((step) => (
              <div key={step.title}>
                <step.icon className="size-7 text-orange-400" aria-hidden />
                <h3 className="mt-3 font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-stone-400">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Custom manufacturing */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-orange-600">
              Custom manufacturing
            </p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Built for your menu, from the frame up
            </h2>
            <p className="mt-4 text-muted-foreground">
              Our fabrication shop builds code-compliant custom trailers —
              hood systems, fire suppression, plumbing, electrical and equipment
              packages engineered around how you actually cook. Every build is
              designed with you, documented, and inspection-ready.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              {[
                "Custom lengths, layouts and equipment packages",
                "Full hood, fire suppression and gas systems",
                "Health-department and fire-code compliant builds",
                "Graphics, wraps and finish-out options",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Wrench className="mt-0.5 size-4 shrink-0 text-orange-600" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <Button className="mt-8" asChild>
              <Link href="/custom-builds">
                Start your build <ArrowRight className="ml-1 size-4" aria-hidden />
              </Link>
            </Button>
          </div>
          <div className="rounded-xl border bg-muted/40 p-8">
            <h3 className="font-semibold">Why choose {company.name}?</h3>
            <dl className="mt-6 grid gap-6 sm:grid-cols-2">
              {[
                { term: "Inspection-ready fleet", detail: "Every trailer serviced and documented between rentals." },
                { term: "Real fabrication shop", detail: "Builds and repairs done in-house, not brokered out." },
                { term: "Straightforward pricing", detail: "Clear daily, weekly and monthly rates. No surprise fees." },
                { term: "Local support", detail: "A real team answering the phone when something comes up." },
              ].map((item) => (
                <div key={item.term}>
                  <dt className="font-medium">{item.term}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">{item.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Testimonials placeholder */}
      <section className="bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            What operators say
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                quote:
                  "The trailer was spotless and the walkthrough covered everything. We passed our event inspection with zero issues.",
                name: "Festival food vendor",
              },
              {
                quote:
                  "Renting first let us prove the concept before buying. Six months later they built us our own rig.",
                name: "First-time owner",
              },
              {
                quote:
                  "Delivery, setup and pickup were all on time. That reliability is worth everything during festival season.",
                name: "Catering company",
              },
            ].map((t) => (
              <Card key={t.name}>
                <CardContent className="p-6">
                  <p className="text-sm leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  <p className="mt-4 text-sm font-medium text-muted-foreground">
                    — {t.name}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Service area + FAQ preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <MapPin className="size-6 text-orange-600" aria-hidden /> Service area
            </h2>
            <p className="mt-4 text-muted-foreground">
              Based in Houston, TX — we deliver across the greater metro area
              and throughout the region. Zone-based delivery pricing keeps it
              simple: flat-rate in the metro, per-mile beyond.
            </p>
            <Button variant="outline" className="mt-6" asChild>
              <Link href="/delivery-areas">See delivery zones & pricing</Link>
            </Button>
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Common questions</h2>
            <dl className="mt-4 space-y-4">
              {[
                {
                  q: "Do I need a special license to tow a trailer?",
                  a: "Most of our trailers tow with a standard driver's license and a properly rated truck. We confirm towing requirements before pickup.",
                },
                {
                  q: "What's included in a rental?",
                  a: "All listed equipment, a full walkthrough, and support during your rental. Propane and consumables are provided by you.",
                },
                {
                  q: "Is insurance required?",
                  a: "Yes — general liability plus hired & non-owned auto coverage. See our insurance requirements page for details.",
                },
              ].map((item) => (
                <div key={item.q}>
                  <dt className="font-medium">{item.q}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">{item.a}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/faq"
              className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-orange-700 hover:underline"
            >
              All FAQs <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-orange-600 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to get rolling?
            </h2>
            <p className="mt-2 text-orange-100">
              Tell us what you need — we&apos;ll have a quote back to you within one
              business day.
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <Button size="lg" variant="secondary" asChild>
              <Link href="/quote">Request a Quote</Link>
            </Button>
            {company.phone && (
              <Button
                size="lg"
                variant="outline"
                className="border-orange-300 bg-transparent text-white hover:bg-orange-700 hover:text-white"
                asChild
              >
                <a href={`tel:${company.phone.replace(/[^0-9+]/g, "")}`}>
                  Call {company.phone}
                </a>
              </Button>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
