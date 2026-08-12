import type { Metadata } from "next"

import { getCompanyInfo } from "@/lib/db/settings"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How we collect, use and protect your information.",
}

export default async function PrivacyPage() {
  const company = await getCompanyInfo()

  return (
    <>
      <PageHeader eyebrow="Legal" title="Privacy policy" />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground">
          <p>
            This policy describes how {company.name} (&ldquo;we&rdquo;,
            &ldquo;us&rdquo;) collects and uses information when you use our
            website and services. This is placeholder content — replace with
            counsel-reviewed policy language before production launch.
          </p>
          <section className="space-y-2">
            <h2>Information we collect</h2>
            <p>
              Contact details you submit through quote and contact forms (name,
              company, email, phone), rental request details, account
              information when you register, and standard technical data such
              as marketing attribution parameters (UTM tags) on the pages you
              arrived through.
            </p>
          </section>
          <section className="space-y-2">
            <h2>How we use it</h2>
            <p>
              To respond to inquiries, prepare quotes, manage rentals and
              purchases, improve our services, and — only where you&apos;ve agreed —
              send relevant updates. We do not sell your personal information.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Sharing</h2>
            <p>
              We share information only with service providers needed to run
              our business (e.g. payment processing, CRM and messaging
              platforms), under contracts limiting their use of it.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Retention & security</h2>
            <p>
              We keep records as long as needed for business and legal
              purposes, and protect them with role-based access controls and
              encrypted infrastructure.
            </p>
          </section>
          <section className="space-y-2">
            <h2>Your choices</h2>
            <p>
              Contact us at {company.email || "our contact page"} to access,
              correct or delete your information, or to opt out of marketing.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}
