import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "Rental Requirements",
  description:
    "What you need to rent a food trailer: identification, insurance, deposit, towing requirements and operating rules.",
}

export default function RentalRequirementsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Rentals"
        title="Rental requirements"
        description="Everything you need before pickup or delivery day."
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-10">
          <section>
            <h2 className="text-xl font-semibold">1. Identification & agreement</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm leading-relaxed text-muted-foreground">
              <li>Valid government-issued photo ID for the renter of record.</li>
              <li>Signed rental agreement before the trailer leaves the yard.</li>
              <li>Renter must be 21 or older.</li>
            </ul>
          </section>
          <section>
            <h2 className="text-xl font-semibold">2. Insurance</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm leading-relaxed text-muted-foreground">
              <li>General liability coverage for your operation.</li>
              <li>Hired & non-owned auto coverage if you tow the trailer yourself.</li>
              <li>Certificate of insurance naming us as additional insured.</li>
            </ul>
            <Button variant="outline" size="sm" className="mt-4" asChild>
              <Link href="/insurance-requirements">Full insurance details</Link>
            </Button>
          </section>
          <section>
            <h2 className="text-xl font-semibold">3. Security deposit</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Each trailer lists a refundable security deposit, held at booking
              and returned after the post-rental inspection, less any damage,
              missing-equipment or excessive-cleaning charges.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold">4. Towing (self-pickup)</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm leading-relaxed text-muted-foreground">
              <li>Tow vehicle rated for the trailer&apos;s loaded weight (GVWR is listed on each trailer page).</li>
              <li>Correct hitch and ball size — bumper-pull or gooseneck as listed.</li>
              <li>Working 7-pin light hookup and functioning brake controller where required.</li>
              <li>We verify your setup at pickup; unsafe rigs will not leave the yard.</li>
            </ul>
          </section>
          <section>
            <h2 className="text-xl font-semibold">5. Operating rules</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm leading-relaxed text-muted-foreground">
              <li>You are responsible for health permits, sales permissions and event compliance.</li>
              <li>No modification, drilling or affixing to the trailer.</li>
              <li>Propane use per the walkthrough instructions; tanks off during transport.</li>
              <li>Return with equipment cleaned and grease disposed of properly.</li>
            </ul>
          </section>
        </div>
        <div className="mt-12 rounded-lg border bg-muted/40 p-6">
          <h2 className="font-semibold">Questions about qualifying?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tell us about your event or business and we&apos;ll walk you through it.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
