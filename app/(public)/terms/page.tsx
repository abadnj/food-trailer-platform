import type { Metadata } from "next"

import { getCompanyInfo } from "@/lib/db/settings"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms governing use of our website and services.",
}

export default async function TermsPage() {
  const company = await getCompanyInfo()

  return (
    <>
      <PageHeader eyebrow="Legal" title="Terms of service" />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground">
          <p>
            These terms govern your use of the {company.name} website and
            services. This is placeholder content — replace with
            counsel-reviewed terms before production launch.
          </p>
          <section className="space-y-2">
            <h2>Quotes & estimates</h2>
            <p>
              Prices shown on this website are estimates. Final pricing is
              confirmed in a written quote and rental agreement. Quotes expire
              on the date stated on the quote.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Rentals</h2>
            <p>
              All rentals are governed by a separate rental agreement covering
              deposits, insurance requirements, care of equipment, and return
              conditions. Availability shown online is informational and not a
              confirmed reservation until we confirm in writing.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Sales & custom builds</h2>
            <p>
              Trailer sales and custom manufacturing projects are governed by
              individual purchase or build agreements, including specifications,
              payment schedules and delivery timelines.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Acceptable use</h2>
            <p>
              Do not misuse this website, submit false information, or attempt
              to access non-public systems or data.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Liability</h2>
            <p>
              The website is provided &ldquo;as is.&rdquo; To the maximum extent
              permitted by law, we disclaim warranties regarding website
              content, and our liability related to website use is limited.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}
