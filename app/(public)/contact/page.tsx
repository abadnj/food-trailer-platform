import { Suspense } from "react"
import type { Metadata } from "next"
import { Mail, MapPin, Phone } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { PageHeader } from "@/components/shared/page-header"

import { ContactForm } from "./contact-form"

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Questions about rentals, sales or custom builds? Call, email or send us a message — we respond within one business day.",
}

export default async function ContactPage() {
  const [company, supabase] = await Promise.all([
    getCompanyInfo(),
    createClient(),
  ])

  const { data: location } = await supabase
    .from("locations")
    .select("name, address_line_1, address_line_2, city, state, postal_code")
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle()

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
            <h2 className="font-semibold text-foreground">Yard hours</h2>
            <p className="mt-2">
              Monday–Friday: 8am–5pm
              <br />
              Saturday: 9am–1pm (pickups by appointment)
              <br />
              Sunday: closed
            </p>
          </div>
        </aside>
      </div>
    </>
  )
}
