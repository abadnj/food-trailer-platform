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
import { getPopularFeatures } from "@/lib/db/features"
import { formatEnumLabel } from "@/lib/utils/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { HeroSection } from "@/components/layout/hero-section"
import { QuoteCTA } from "@/components/shared/quote-cta"
import { SectionHeading } from "@/components/shared/section-heading"
import { TrailerCard } from "@/components/trailers/trailer-card"
import type { PublicTrailerCard } from "@/lib/db/catalog"

const CATALOG_SELECT =
  "*, trailer_categories(id, name, slug), trailer_photos(*), trailer_feature_assignments(value, trailer_features(id, name))"

export default async function HomePage() {
  const supabase = await createClient()
  const [company, popularFeatures] = await Promise.all([
    getCompanyInfo(),
    getPopularFeatures(10),
  ])

  const [{ data: featuredRentals }, { data: featuredSales }, { data: location }] =
    await Promise.all([
      supabase
        .from("trailers")
        .select(CATALOG_SELECT)
        .eq("website_visible", true)
        .eq("rental_enabled", true)
        .is("deleted_at", null)
        .order("featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("trailers")
        .select(CATALOG_SELECT)
        .eq("website_visible", true)
        .eq("sale_enabled", true)
        .is("deleted_at", null)
        .order("featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("locations")
        .select("city, state")
        .eq("is_active", true)
        .order("created_at")
        .limit(1)
        .maybeSingle(),
    ])

  const rentals = (featuredRentals ?? []) as unknown as PublicTrailerCard[]
  const sales = (featuredSales ?? []) as unknown as PublicTrailerCard[]
  const base = [location?.city, location?.state].filter(Boolean).join(", ")

  return (
    <>
      <HeroSection
        eyebrow="Food trailer rentals · sales · manufacturing"
        title="Rent. Buy. Build."
        description={
          <p>
            Rent a fully equipped commercial food trailer for your next event or
            season, purchase a ready-to-operate rig, or commission a custom
            trailer built around your menu. One shop, all three.
          </p>
        }
        actions={
          <>
            <Button size="lg" asChild>
              <Link href="/rentals">
                Browse Rental Trailers
                <ArrowRight className="ml-1 size-4" aria-hidden />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 bg-transparent text-stone-100 hover:bg-stone-800 hover:text-stone-50"
              asChild
            >
              <Link href="/sales">Trailers for Sale</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-stone-600 bg-transparent text-stone-100 hover:bg-stone-800 hover:text-stone-50"
              asChild
            >
              <Link href="/custom-builds">Build a Custom Trailer</Link>
            </Button>
          </>
        }
      />

      {/* 2. Three primary service cards */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: KeyRound,
              title: "Trailer Rentals",
              description:
                "Daily, weekly and monthly rentals of inspection-ready commercial kitchens. Pickup or delivery.",
              href: "/rentals",
              cta: "Browse rentals",
            },
            {
              icon: Handshake,
              title: "Trailers for Sale",
              description:
                "Turnkey trailers ready to operate — inspected, serviced and documented before handover.",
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
                  {service.cta}
                  <ArrowRight className="size-3.5" aria-hidden />
                  <span className="absolute inset-0" aria-hidden />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 3. Featured rental trailers */}
      <section className="bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading
            title="Featured rental trailers"
            description="Ready to cook. Reserve yours today."
            action={
              <Button variant="outline" asChild className="hidden sm:inline-flex">
                <Link href="/rentals">View all rentals</Link>
              </Button>
            }
          />
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {rentals.length > 0 ? (
              rentals.map((trailer) => (
                <TrailerCard key={trailer.id} trailer={trailer} mode="rental" />
              ))
            ) : (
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

      {/* 4. Featured trailers for sale */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading
          title="Trailers for sale"
          description="Turnkey rigs, inspected and ready to operate."
          action={
            <Button variant="outline" asChild className="hidden sm:inline-flex">
              <Link href="/sales">View all for sale</Link>
            </Button>
          }
        />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {sales.length > 0 ? (
            sales.map((trailer) => (
              <TrailerCard key={trailer.id} trailer={trailer} mode="sale" />
            ))
          ) : (
            <p className="text-muted-foreground">
              Sale inventory is being added — check back soon.
            </p>
          )}
        </div>
        <Button variant="outline" asChild className="mt-6 w-full sm:hidden">
          <Link href="/sales">View all for sale</Link>
        </Button>
      </section>

      {/* 5. How trailer rentals work */}
      <section className="bg-stone-950 text-stone-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading
            title="How trailer rentals work"
            description="Four steps from browsing to cooking."
            tone="inverse"
          />
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: UtensilsCrossed,
                title: "Pick your trailer",
                description:
                  "Browse the fleet and choose the kitchen that fits your menu and volume.",
              },
              {
                icon: CalendarCheck,
                title: "Check availability",
                description:
                  "Select your dates to confirm the trailer is free, then request a quote.",
              },
              {
                icon: ShieldCheck,
                title: "Sign and insure",
                description:
                  "Rental agreement, proof of insurance, and a refundable deposit.",
              },
              {
                icon: Truck,
                title: "Pick up or delivery",
                description:
                  "Tow it yourself, or we deliver, level and walk you through it on site.",
              },
            ].map((step, index) => (
              <li key={step.title}>
                <step.icon className="size-7 text-orange-400" aria-hidden />
                <h3 className="mt-3 font-semibold">
                  {index + 1}. {step.title}
                </h3>
                <p className="mt-2 text-sm text-stone-400">{step.description}</p>
              </li>
            ))}
          </ol>
          <Button className="mt-10" asChild>
            <Link href="/rental-requirements">
              See rental requirements
              <ArrowRight className="ml-1 size-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>

      {/* 6. Popular trailer features and capabilities — sourced from the fleet */}
      {popularFeatures.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Capabilities"
            title="What our trailers are equipped with"
            description="The equipment most common across our current fleet. Every listing shows exactly what that unit includes."
          />
          <ul className="mt-8 flex flex-wrap gap-3">
            {popularFeatures.map((feature) => (
              <li key={feature.id}>
                <Link
                  href="/rentals"
                  className="flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-orange-300 hover:bg-orange-50"
                >
                  {feature.name}
                  <Badge variant="secondary" className="font-normal">
                    {feature.trailerCount}
                  </Badge>
                  <span className="sr-only">
                    {" "}
                    — {formatEnumLabel(feature.category)}, available on{" "}
                    {feature.trailerCount}{" "}
                    {feature.trailerCount === 1 ? "trailer" : "trailers"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7. Custom manufacturing */}
      <section className="border-y bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <SectionHeading
                eyebrow="Custom manufacturing"
                title="Built for your menu, from the frame up"
                description="Our shop builds code-compliant custom trailers — hood systems, fire suppression, plumbing, electrical and equipment packages engineered around how you actually cook."
              />
              <ul className="mt-6 space-y-3 text-sm">
                {[
                  "Custom lengths, layouts and equipment packages",
                  "Full hood, fire suppression and gas systems",
                  "Built to pass health department and fire inspection",
                  "Graphics, wraps and finish-out options",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Wrench
                      className="mt-0.5 size-4 shrink-0 text-orange-600"
                      aria-hidden
                    />
                    {item}
                  </li>
                ))}
              </ul>
              <Button className="mt-8" asChild>
                <Link href="/custom-builds">
                  Start your build
                  <ArrowRight className="ml-1 size-4" aria-hidden />
                </Link>
              </Button>
            </div>

            {/* 8. Why choose us */}
            <div className="rounded-xl border bg-background p-8">
              <h2 className="font-semibold">Why choose {company.name}?</h2>
              <dl className="mt-6 grid gap-6 sm:grid-cols-2">
                {[
                  {
                    term: "Inspection-ready fleet",
                    detail:
                      "Every trailer serviced and documented between rentals.",
                  },
                  {
                    term: "A real fabrication shop",
                    detail: "Builds and repairs done in-house, not brokered out.",
                  },
                  {
                    term: "Straightforward pricing",
                    detail:
                      "Clear daily, weekly and monthly rates. Fees stated up front.",
                  },
                  {
                    term: "Local support",
                    detail:
                      "A team that answers the phone when something comes up mid-service.",
                  },
                ].map((item) => (
                  <div key={item.term}>
                    <dt className="font-medium">{item.term}</dt>
                    <dd className="mt-1 text-sm text-muted-foreground">
                      {item.detail}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Testimonial placeholders */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <SectionHeading
          title="What operators say"
          description="Placeholder quotes — replace with approved customer testimonials before launch."
        />
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            {
              quote:
                "The trailer was spotless and the walkthrough covered everything we needed to know.",
              name: "Festival food vendor",
            },
            {
              quote:
                "Renting first let us prove the concept before committing to buying our own rig.",
              name: "First-time owner",
            },
            {
              quote:
                "Delivery, setup and pickup were all on schedule, which matters during festival season.",
              name: "Catering company",
            },
          ].map((testimonial) => (
            <Card key={testimonial.name}>
              <CardContent className="p-6">
                <blockquote className="text-sm leading-relaxed">
                  &ldquo;{testimonial.quote}&rdquo;
                </blockquote>
                <p className="mt-4 text-sm font-medium text-muted-foreground">
                  — {testimonial.name}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* 10 & 11. Service area and FAQ preview */}
      <section className="border-t bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-2">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                <MapPin className="size-6 text-orange-600" aria-hidden />
                Service area
              </h2>
              <p className="mt-4 text-muted-foreground">
                {base
                  ? `Based in ${base}, we deliver across the metro area and throughout the surrounding region.`
                  : "We deliver across our metro area and throughout the surrounding region."}{" "}
                Delivery is zone-based, so pricing stays predictable: flat rate
                close in, per-mile further out.
              </p>
              <Button variant="outline" className="mt-6" asChild>
                <Link href="/delivery-areas">See delivery areas</Link>
              </Button>
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                Common questions
              </h2>
              <dl className="mt-4 space-y-4">
                {[
                  {
                    q: "Do I need a special license to tow a trailer?",
                    a: "Most of our trailers tow with a standard driver's license and a properly rated truck. We confirm the requirements for your specific unit before pickup.",
                  },
                  {
                    q: "What's included in a rental?",
                    a: "All equipment listed on the trailer page, a full operational walkthrough, and support during your rental.",
                  },
                  {
                    q: "Is insurance required?",
                    a: "Yes. Coverage requirements are listed on our insurance requirements page.",
                  },
                ].map((item) => (
                  <div key={item.q}>
                    <dt className="font-medium">{item.q}</dt>
                    <dd className="mt-1 text-sm text-muted-foreground">
                      {item.a}
                    </dd>
                  </div>
                ))}
              </dl>
              <Link
                href="/faq"
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-orange-700 hover:underline"
              >
                Read all FAQs
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 12. Final CTA */}
      <QuoteCTA
        description="Tell us what you need — rental, purchase or custom build — and we'll have a quote back to you within one business day."
        secondaryLabel="Browse Trailers"
        secondaryHref="/rentals"
        phone={company.phone}
      />
    </>
  )
}
