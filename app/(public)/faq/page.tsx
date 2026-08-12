import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers about renting, buying and custom-building food trailers: licensing, insurance, towing, delivery and more.",
}

const faqs: { category: string; items: { q: string; a: string }[] }[] = [
  {
    category: "Rentals",
    items: [
      {
        q: "What is the minimum rental period?",
        a: "Most trailers have a 1–3 day minimum depending on the unit. Each trailer's page lists its minimum rental duration.",
      },
      {
        q: "What's included with a rental?",
        a: "All equipment listed on the trailer page, a full operational walkthrough at pickup or delivery, and phone support during your rental. You supply propane, consumables and smallwares.",
      },
      {
        q: "Do you deliver?",
        a: "Yes. Delivery is zone-based: flat-rate in the metro area and per-mile beyond. See the Delivery Areas page for current pricing.",
      },
      {
        q: "What do I need to tow a trailer myself?",
        a: "A tow vehicle rated for the trailer's loaded weight, the correct hitch (listed per trailer), working trailer-light hookup, and a standard driver's license for most units.",
      },
      {
        q: "Is a deposit required?",
        a: "Yes, each trailer lists a refundable security deposit. It's returned after the post-rental inspection, less any damage or cleaning charges.",
      },
    ],
  },
  {
    category: "Requirements",
    items: [
      {
        q: "Do I need insurance to rent?",
        a: "Yes — general liability coverage and hired & non-owned auto coverage naming us as additional insured. Details are on the Insurance Requirements page.",
      },
      {
        q: "Do I need permits to operate?",
        a: "You are responsible for your own health permits, sales tax registration and event permissions. Our trailers are built to pass health inspection, and we can provide spec documentation your inspector may ask for.",
      },
    ],
  },
  {
    category: "Buying & custom builds",
    items: [
      {
        q: "Do your sale trailers come with equipment?",
        a: "Yes — every sale listing itemizes the included equipment. Trailers are inspected and serviced before handover.",
      },
      {
        q: "How long does a custom build take?",
        a: "Typical builds run 8–16 weeks depending on size, equipment lead times and finish-out. We provide a schedule with your quote.",
      },
      {
        q: "Can you help with financing?",
        a: "We work with several equipment financing partners and can point you in the right direction — mention financing interest when you request a quote.",
      },
    ],
  },
]

export default function FaqPage() {
  return (
    <>
      <PageHeader
        eyebrow="Help"
        title="Frequently asked questions"
        description="Renting, buying, building — here's what operators ask us most."
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        {faqs.map((section) => (
          <section key={section.category} className="mb-10">
            <h2 className="text-xl font-semibold">{section.category}</h2>
            <dl className="mt-4 space-y-6">
              {section.items.map((item) => (
                <div key={item.q}>
                  <dt className="font-medium">{item.q}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <div className="rounded-lg border bg-muted/40 p-6">
          <h2 className="font-semibold">Still have a question?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            We answer every inquiry within one business day.
          </p>
          <Button className="mt-4" asChild>
            <Link href="/contact">Contact us</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
