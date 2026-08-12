import type { Metadata } from "next"
import Link from "next/link"
import { Clock, FileCheck2, Mail, ShieldCheck, Upload } from "lucide-react"

import { getCompanyInfo } from "@/lib/db/settings"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { PageHeader } from "@/components/shared/page-header"
import { PolicyNotice } from "@/components/shared/policy-notice"
import { QuoteCTA } from "@/components/shared/quote-cta"

export const metadata: Metadata = {
  title: "Insurance Requirements",
  description:
    "What insurance you need to rent a commercial food trailer, how to submit your certificate, and what we check before release.",
  alternates: { canonical: "/insurance-requirements" },
  openGraph: {
    title: "Insurance Requirements",
    description:
      "Coverage that protects you, your customers and the trailer.",
    url: "/insurance-requirements",
  },
}

const coverageTypes = [
  {
    name: "General liability",
    purpose:
      "Covers third-party injury or property damage arising from your food service operation.",
    when: "Every rental",
  },
  {
    name: "Auto liability extending to a towed trailer",
    purpose:
      "Covers the trailer while it is being towed on public roads by you or a named driver.",
    when: "When you collect the trailer yourself",
  },
  {
    name: "Physical damage / equipment coverage",
    purpose:
      "Covers damage to the trailer and its equipment while it is in your possession.",
    when: "Recommended for every rental",
  },
]

export default async function InsuranceRequirementsPage() {
  const company = await getCompanyInfo()

  return (
    <>
      <PageHeader
        eyebrow="How it works"
        title="Insurance requirements"
        description="Coverage that protects you, your customers and the trailer."
      />

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="leading-relaxed text-muted-foreground">
          Every rental needs insurance in place before the trailer leaves our
          yard. Below is the kind of coverage we ask about and how the paperwork
          works. The specific limits and wording that apply to your booking come
          with your rental agreement, so you have them confirmed in writing
          rather than having to infer them from a web page.
        </p>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">Types of coverage</h2>
          <div className="mt-4 overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <caption className="sr-only">
                Insurance coverage types, what each protects against, and when it
                applies
              </caption>
              <thead className="bg-muted/60 text-left">
                <tr>
                  <th scope="col" className="p-3 font-medium">
                    Coverage
                  </th>
                  <th scope="col" className="p-3 font-medium">
                    What it protects
                  </th>
                  <th scope="col" className="p-3 font-medium">
                    When it applies
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {coverageTypes.map((coverage) => (
                  <tr key={coverage.name}>
                    <th scope="row" className="p-3 text-left font-medium">
                      {coverage.name}
                    </th>
                    <td className="p-3 text-muted-foreground">
                      {coverage.purpose}
                    </td>
                    <td className="p-3 text-muted-foreground">{coverage.when}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PolicyNotice className="mt-4">
            Minimum coverage limits, required policy endorsements and
            additional-insured wording are set by company policy and are not
            published here yet. These will be configurable in system settings so
            they can be updated without a code change, and confirmed on each
            rental agreement.
          </PolicyNotice>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">
            How to submit your certificate
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Card>
              <CardContent className="p-5">
                <p className="flex items-center gap-2 font-medium">
                  <Mail className="size-4 text-orange-600" aria-hidden />
                  Today: email or broker
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Email your certificate of insurance to us, or have your broker
                  send it directly. We confirm receipt and flag anything missing
                  well before your pickup or delivery date.
                </p>
                {company.email && (
                  <Button variant="outline" size="sm" className="mt-4" asChild>
                    <a href={`mailto:${company.email}`}>Email your certificate</a>
                  </Button>
                )}
              </CardContent>
            </Card>
            <Card className="border-dashed">
              <CardContent className="p-5">
                <p className="flex items-center gap-2 font-medium">
                  <Upload className="size-4 text-muted-foreground" aria-hidden />
                  Coming soon: secure upload
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  We&apos;re building secure document upload into your customer
                  account. You&apos;ll be able to upload your certificate, see its
                  approval status, and get a reminder before it expires — no
                  email round-trips.
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
                  Not available yet. Use email in the meantime.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">What happens next</h2>
          <ol className="mt-4 space-y-4">
            {[
              {
                icon: FileCheck2,
                title: "We review your certificate",
                description:
                  "We check the coverage lines, dates and named parties against the requirements for your booking.",
              },
              {
                icon: ShieldCheck,
                title: "We confirm you're cleared",
                description:
                  "You get written confirmation that insurance is satisfied, or a specific list of what still needs fixing.",
              },
              {
                icon: Clock,
                title: "Coverage stays valid through your rental",
                description:
                  "Your policy needs to remain in force for the full rental period, including any extension you request later.",
              },
            ].map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-800"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <div>
                  <p className="flex items-center gap-2 font-medium">
                    <step.icon className="size-4 text-orange-600" aria-hidden />
                    {step.title}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold">
            Don&apos;t have coverage yet?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Short-term and event-based policies are widely available, and most
            renters arrange one within a few days. Ask us and we can point you
            toward brokers other operators have worked with — we don&apos;t sell
            insurance ourselves and we don&apos;t take a commission.
          </p>
        </section>

        <div className="mt-12 rounded-lg border bg-muted/40 p-6">
          <h2 className="font-semibold">Need help with the paperwork?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Send us your broker&apos;s contact details and we&apos;ll request the
            certificate directly.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/contact">Contact us</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/rental-requirements">All rental requirements</Link>
            </Button>
          </div>
        </div>
      </div>

      <QuoteCTA
        title="Insurance sorted? Let's find your trailer."
        secondaryLabel="Browse Trailers"
        secondaryHref="/rentals"
      />
    </>
  )
}
