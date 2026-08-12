import type { Metadata } from "next"
import Link from "next/link"

import { getCompanyInfo } from "@/lib/db/settings"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Food trailer rentals, sales and custom manufacturing — built and maintained by people who know mobile kitchens.",
}

export default async function AboutPage() {
  const company = await getCompanyInfo()

  return (
    <>
      <PageHeader
        eyebrow="About"
        title={`About ${company.name}`}
        description="Rentals, sales and custom manufacturing under one roof."
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-6 leading-relaxed">
          <p>
            We started with a simple observation: great food businesses fail on
            bad equipment. Trailers that leak, wiring that trips breakers mid
            service, fryers that never hold temperature. So we built a company
            around doing mobile kitchens right — from the frame up.
          </p>
          <p>
            Today we run a rental fleet of fully equipped, inspection-ready
            trailers, sell turnkey rigs we&apos;d be proud to operate ourselves, and
            fabricate custom builds designed around each operator&apos;s menu and
            workflow. Every trailer that leaves our yard is serviced,
            documented and ready to cook.
          </p>
          <h2 className="pt-4 text-xl font-semibold">What we believe</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>
              <strong>Equipment should never be the reason you fail.</strong>{" "}
              Everything we rent or sell is maintained like we depend on it —
              because your business does.
            </li>
            <li>
              <strong>Straight answers, straight pricing.</strong> Clear rates,
              clear requirements, no surprise fees.
            </li>
            <li>
              <strong>Local, long-term relationships.</strong> Many of our
              custom-build customers started as weekend renters. We grow when
              you grow.
            </li>
          </ul>
        </div>
        <div className="mt-10 flex flex-wrap gap-4">
          <Button asChild>
            <Link href="/rentals">Browse the fleet</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/contact">Get in touch</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
