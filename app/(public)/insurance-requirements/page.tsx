import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "Insurance Requirements",
  description:
    "Insurance coverage required to rent a food trailer: general liability, auto coverage and certificate details.",
}

export default function InsuranceRequirementsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Rentals"
        title="Insurance requirements"
        description="Coverage that protects you, your customers and the trailer."
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-10">
          <section>
            <h2 className="text-xl font-semibold">Required coverage</h2>
            <div className="mt-4 overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 text-left">
                  <tr>
                    <th className="p-3 font-medium">Coverage</th>
                    <th className="p-3 font-medium">Minimum limit</th>
                    <th className="p-3 font-medium">When required</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  <tr>
                    <td className="p-3">General liability</td>
                    <td className="p-3">$1,000,000 per occurrence</td>
                    <td className="p-3">All rentals</td>
                  </tr>
                  <tr>
                    <td className="p-3">Hired & non-owned auto</td>
                    <td className="p-3">$1,000,000 combined single limit</td>
                    <td className="p-3">Self-tow rentals</td>
                  </tr>
                  <tr>
                    <td className="p-3">Property / inland marine</td>
                    <td className="p-3">Trailer replacement value</td>
                    <td className="p-3">Recommended</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Certificate of insurance</h2>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-sm leading-relaxed text-muted-foreground">
              <li>Names us as additional insured for the rental period.</li>
              <li>Shows the coverage lines and limits above.</li>
              <li>Delivered to us before pickup or delivery day.</li>
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">
              Exact certificate wording is provided with your rental agreement.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold">Don&apos;t have coverage yet?</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Short-term event policies are widely available and often
              inexpensive. Most renters obtain a policy the same week. We can
              point you to brokers other operators have used — just ask.
            </p>
          </section>
        </div>
        <div className="mt-12 rounded-lg border bg-muted/40 p-6">
          <h2 className="font-semibold">Need help with the paperwork?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Send us your broker&apos;s email and we&apos;ll handle the certificate request
            directly.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
