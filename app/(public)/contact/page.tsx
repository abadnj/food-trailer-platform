import { Suspense } from "react"
import type { Metadata } from "next"
import { Mail, MapPin, Phone } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { PageHeader } from "@/components/shared/page-header"
import { PolicyNotice } from "@/components/shared/policy-notice"

import { ContactForm } from "./contact-form"

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Questions about rentals, sales or custom builds? Call, email or send us a message — we respond within one business day.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact Us",
    description:
      "Call, email or send us a message — we respond within one business day.",
    url: "/contact",
  },
}

export default async function ContactPage() {
  const [company, supabase] = await Promise.all([
    getCompanyInfo(),
    createClient(),
  ])

  const { data: locations } = await supabase
    .from("locations")
    .select("id, name, address_line_1, address_line_2, city, state, postal_code, phone, email")
    .eq("is_active", true)
    .order("created_at")

  const location = locations?.[0] ?? null

  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Get in touch"
        description="We answer every inquiry within one business day."
      />
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_360px] lg:px-8">
        <Suspense>
          <ContactForm />
        </Suspense>
        <aside className="space-y-6 lg:order-last">
          <div className="rounded-lg border bg-muted/40 p-6">
            <h2 className="font-semibold">Reach us directly</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {company.phone && (
                <li className="flex items-center gap-3">
                  <Phone className="size-4 text-orange-600" aria-hidden />
                  <a
                    href={`tel:${company.phone.replace(/[^0-9+]/g, "")}`}
                    className="hover:underline"
                  >
                    {company.phone}
                  </a>
                </li>
              )}
              {company.email && (
                <li className="flex items-center gap-3">
                  <Mail className="size-4 text-orange-600" aria-hidden />
                  <a href={`mailto:${company.email}`} className="hover:underline">
                    {company.email}
                  </a>
                </li>
              )}
              {location && (
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-orange-600" aria-hidden />
                  <address className="not-italic">
                    {location.address_line_1}
                    {location.address_line_2 && (
                      <>
                        <br />
                        {location.address_line_2}
                      </>
                    )}
                    <br />
                    {location.city}, {location.state} {location.postal_code}
                  </address>
                </li>
              )}
            </ul>
          </div>
          <div className="rounded-lg border p-6 text-sm text-muted-foreground">
            <h2 className="font-semibold text-foreground">Business hours</h2>
            <dl className="mt-3 space-y-1">
              {[
                { day: "Monday – Friday", hours: "8:00am – 5:00pm" },
                { day: "Saturday", hours: "By appointment" },
                { day: "Sunday", hours: "Closed" },
              ].map((row) => (
                <div key={row.day} className="flex justify-between gap-4">
                  <dt>{row.day}</dt>
                  <dd className="font-medium text-foreground">{row.hours}</dd>
                </div>
              ))}
            </dl>
            <PolicyNotice className="mt-4">
              Placeholder hours. Replace with the company&apos;s actual yard and
              office hours, including any seasonal variation.
            </PolicyNotice>
          </div>

          {locations && locations.length > 1 && (
            <div className="rounded-lg border p-6">
              <h2 className="font-semibold">Other locations</h2>
              <ul className="mt-3 space-y-4 text-sm">
                {locations.slice(1).map((extra) => (
                  <li key={extra.id}>
                    <p className="font-medium">{extra.name}</p>
                    <address className="mt-0.5 not-italic text-muted-foreground">
                      {[extra.city, extra.state, extra.postal_code]
                        .filter(Boolean)
                        .join(", ")}
                    </address>
                    {extra.phone && (
                      <a
                        href={`tel:${extra.phone.replace(/[^0-9+]/g, "")}`}
                        className="text-orange-700 hover:underline"
                      >
                        {extra.phone}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
