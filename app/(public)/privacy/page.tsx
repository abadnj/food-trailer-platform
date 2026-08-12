import type { Metadata } from "next"

import { getCompanyInfo } from "@/lib/db/settings"
import { PageHeader } from "@/components/shared/page-header"
import { PolicyNotice } from "@/components/shared/policy-notice"

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How we collect, use and protect information submitted through our website and services.",
  alternates: { canonical: "/privacy" },
  robots: { index: false, follow: true },
}

export default async function PrivacyPage() {
  const company = await getCompanyInfo()

  return (
    <>
      <PageHeader eyebrow="Legal" title="Privacy policy" />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <PolicyNotice className="mb-8">
          This is starter template content, drafted to give the page a
          production-ready structure. It has <strong>not</strong> been reviewed
          by an attorney and should not be relied on as a legal notice. Replace
          it with counsel-approved policy language before launch.
        </PolicyNotice>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground">
          <p>
            This policy describes how {company.name} (&ldquo;we&rdquo;,
            &ldquo;us&rdquo;) handles information when you use our website and
            services.
          </p>

          <section className="space-y-2">
            <h2>Information we collect</h2>
            <p>
              Contact details you submit through quote and contact forms — name,
              company, email and phone. Details of the rental, purchase or build
              you&apos;re enquiring about. Account information if you register.
              And standard technical data, including the marketing attribution
              parameters present on the page you arrived through.
            </p>
          </section>

          <section className="space-y-2">
            <h2>How we use it</h2>
            <p>
              To respond to enquiries, prepare quotes, manage rentals and
              purchases, and improve our services. Where you have agreed to it,
              to send relevant updates. We do not sell your personal information.
            </p>
          </section>

          <section className="space-y-2">
            <h2>Sharing</h2>
            <p>
              We share information only with the service providers needed to
              operate the business — for example payment processing, customer
              relationship management and messaging platforms — under contracts
              that limit how they may use it.
            </p>
          </section>

          <section className="space-y-2">
            <h2>Retention and security</h2>
            <p>
              We keep records for as long as needed for business and legal
              purposes, and protect them with role-based access controls and
              encrypted infrastructure. Specific retention periods are to be
              confirmed as company policy.
            </p>
          </section>

          <section className="space-y-2">
            <h2>Your choices</h2>
            <p>
              Contact us{company.email ? ` at ${company.email}` : ""} to access,
              correct or delete your information, or to opt out of marketing
              communications.
            </p>
          </section>

          <section className="space-y-2">
            <h2>Changes to this policy</h2>
            <p>
              If we update this policy we will revise the date shown on this page
              and, where the change is significant, notify affected customers
              directly.
            </p>
          </section>
        </div>
      </div>
    </>
  )
}
