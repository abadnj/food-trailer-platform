import type { Metadata } from "next"
import Link from "next/link"
import { Factory, Handshake, Headphones, KeyRound, MapPin } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { HeroSection } from "@/components/layout/hero-section"
import { PolicyNotice } from "@/components/shared/policy-notice"
import { QuoteCTA } from "@/components/shared/quote-cta"
import { SectionHeading } from "@/components/shared/section-heading"

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Commercial food trailer rentals, sales and custom manufacturing under one roof — who we are and how we work.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About Us",
    description:
      "Rentals, sales and custom manufacturing under one roof.",
    url: "/about",
  },
}

export default async function AboutPage() {
  const [company, supabase] = await Promise.all([
    getCompanyInfo(),
    createClient(),
  ])

  const { data: location } = await supabase
    .from("locations")
    .select("city, state")
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle()

  const base = [location?.city, location?.state].filter(Boolean).join(", ")

  const businessLines = [
    {
      icon: KeyRound,
      title: "The rental business",
      body: "Our rental fleet gives operators a way to trade without committing six figures up front. Whether it's a single weekend at a festival or a full season, you get an inspection-ready kitchen, a documented walkthrough and someone to call if a fryer stops holding temperature mid-service.",
      href: "/rentals",
      cta: "Browse rentals",
    },
    {
      icon: Handshake,
      title: "Trailer sales",
      body: "We sell trailers we'd be willing to operate ourselves. Every unit is inspected and serviced before handover, and each listing itemizes exactly what equipment is included — so you're buying a known quantity rather than a promise.",
      href: "/sales",
      cta: "See trailers for sale",
    },
    {
      icon: Factory,
      title: "Custom manufacturing",
      body: "Our shop designs and builds trailers around a specific menu and workflow. Frame, body, utilities, hood and finish-out are all done in-house, which means one team is accountable for the whole unit — and still knows it years later when it needs service.",
      href: "/custom-builds",
      cta: "Explore custom builds",
    },
    {
      icon: Headphones,
      title: "Customer support",
      body: "Equipment problems don't wait for business hours, and a trailer that won't run is a day of lost revenue. We keep support close to the shop floor so the person answering the phone can actually diagnose the problem, not just log a ticket.",
      href: "/contact",
      cta: "Get in touch",
    },
  ]

  return (
    <>
      <HeroSection
        eyebrow="About"
        title={`About ${company.name}`}
        description={
          <p>
            Rentals, sales and custom manufacturing under one roof — so the same
            team that builds a trailer is the one that maintains it.
          </p>
        }
        size="compact"
        actions={
          <Button size="lg" asChild>
            <Link href="/contact">Talk to us</Link>
          </Button>
        }
      />

      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        {/* Company introduction */}
        <section>
          <SectionHeading
            eyebrow="Who we are"
            title="Mobile kitchens, done properly"
          />
          <div className="mt-5 space-y-4 leading-relaxed text-muted-foreground">
            <p>
              We work with food trailers every day — renting them out,
              refurbishing them, selling them and building new ones. That gives
              us a fairly unsentimental view of what actually matters in a mobile
              kitchen: whether the electrical holds under load, whether the cook
              line lets two people work without colliding, and whether the unit
              passes inspection without a scramble.
            </p>
            <p>
              Those are the things we optimise for. A trailer that looks good in
              photos but trips a breaker at peak service isn&apos;t a trailer
              we&apos;d rent to you.
            </p>
          </div>
          <PolicyNotice className="mt-6">
            This is placeholder introduction copy. Replace with the company&apos;s
            own history and background — we&apos;ve deliberately avoided claiming
            years in business, customer counts, certifications or awards, since
            those aren&apos;t recorded anywhere in this project.
          </PolicyNotice>
        </section>

        {/* Mission / value proposition */}
        <section className="mt-14">
          <SectionHeading
            eyebrow="What we're for"
            title="Equipment should never be why you fail"
          />
          <p className="mt-5 leading-relaxed text-muted-foreground">
            Great food businesses fail for avoidable reasons: trailers that leak,
            wiring that can&apos;t carry the load, equipment that was never
            serviced. Our job is to take that category of failure off the table so
            the only thing you have to get right is the food and the service.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              {
                title: "Maintained like we depend on it",
                body: "Because we do — most of our fleet goes back out within days.",
              },
              {
                title: "Straight answers on pricing",
                body: "Rates and fees stated before you sign, not discovered afterwards.",
              },
              {
                title: "Built for the long term",
                body: "Many custom-build customers started as weekend renters.",
              },
            ].map((value) => (
              <Card key={value.title}>
                <CardContent className="p-5">
                  <p className="font-medium">{value.title}</p>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {value.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Business lines */}
        <section className="mt-14">
          <SectionHeading
            eyebrow="What we do"
            title="Three sides of the same business"
          />
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {businessLines.map((line) => (
              <Card key={line.title}>
                <CardContent className="p-6">
                  <line.icon className="size-7 text-orange-600" aria-hidden />
                  <h3 className="mt-3 text-lg font-semibold">{line.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {line.body}
                  </p>
                  <Link
                    href={line.href}
                    className="mt-4 inline-block text-sm font-medium text-orange-700 hover:underline"
                  >
                    {line.cta}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Service region */}
        <section className="mt-14">
          <SectionHeading
            eyebrow="Where we work"
            title="Service region"
          />
          <div className="mt-5 rounded-lg border bg-muted/40 p-6">
            <p className="flex items-start gap-3 leading-relaxed text-muted-foreground">
              <MapPin
                className="mt-0.5 size-5 shrink-0 text-orange-600"
                aria-hidden
              />
              <span>
                {base
                  ? `We operate out of ${base}, delivering across the metro area and throughout the surrounding region.`
                  : "We deliver across our metro area and throughout the surrounding region."}{" "}
                Delivery is zone-based on driving distance from the yard, and
                deliveries beyond the published zones are quoted individually.
              </span>
            </p>
            <Button variant="outline" className="mt-5" asChild>
              <Link href="/delivery-areas">See delivery areas and zones</Link>
            </Button>
          </div>
        </section>
      </div>

      <QuoteCTA
        title="Let's talk about what you need"
        description="Rental, purchase or a custom build — tell us the plan and we'll tell you honestly what fits."
        secondaryLabel="Browse Trailers"
        secondaryHref="/rentals"
        phone={company.phone}
      />
    </>
  )
}
