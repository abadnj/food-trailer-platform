import type { Metadata } from "next"
import Link from "next/link"
import { Check } from "lucide-react"

import { RENTAL_REQUIREMENT_SECTIONS } from "@/lib/content/rental-requirements"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { PolicyNotice } from "@/components/shared/policy-notice"
import { QuoteCTA } from "@/components/shared/quote-cta"

export const metadata: Metadata = {
  title: "Rental Requirements",
  description:
    "What you need to rent a commercial food trailer: eligibility, licence, insurance, deposits, pickup, delivery, towing, utilities and returns.",
  alternates: { canonical: "/rental-requirements" },
  openGraph: {
    title: "Rental Requirements",
    description:
      "Everything you need before pickup or delivery day, in one place.",
    url: "/rental-requirements",
  },
}

export default function RentalRequirementsPage() {
  return (
    <>
      <PageHeader
        eyebrow="How it works"
        title="Rental requirements"
        description="Everything you need in place before pickup or delivery day."
      />

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav
            aria-label="Requirement sections"
            className="lg:sticky lg:top-28 lg:self-start"
          >
            <p className="mb-3 text-sm font-semibold">On this page</p>
            <ol className="grid gap-1">
              {RENTAL_REQUIREMENT_SECTIONS.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="block rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="min-w-0">
            <p className="mb-8 leading-relaxed text-muted-foreground">
              These are the requirements we work through with every renter. The
              exact figures for your booking — deposit, fees, coverage limits —
              are confirmed in your written quote and rental agreement, so you
              have them documented before you commit.
            </p>

            <div className="space-y-10">
              {RENTAL_REQUIREMENT_SECTIONS.map((section, index) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-28 border-t pt-8 first:border-t-0 first:pt-0"
                >
                  <h2 className="text-xl font-semibold">
                    <span className="text-muted-foreground">{index + 1}.</span>{" "}
                    {section.title}
                  </h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {section.summary}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {section.points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm">
                        <Check
                          className="mt-0.5 size-4 shrink-0 text-orange-600"
                          aria-hidden
                        />
                        <span className="leading-relaxed">{point}</span>
                      </li>
                    ))}
                  </ul>
                  {section.policy && (
                    <PolicyNotice className="mt-4">{section.policy}</PolicyNotice>
                  )}
                </section>
              ))}
            </div>

            <div className="mt-12 rounded-lg border bg-muted/40 p-6">
              <h2 className="font-semibold">Questions about qualifying?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tell us about your event or business and we&apos;ll walk you
                through exactly what applies to your booking.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/contact">Contact us</Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/insurance-requirements">
                    Insurance requirements
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <QuoteCTA
        title="Ready to book a trailer?"
        description="Browse the fleet and check your dates, or send us your requirements and we'll recommend a unit."
        secondaryLabel="Browse Trailers"
        secondaryHref="/rentals"
      />
    </>
  )
}
