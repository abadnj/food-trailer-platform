import type { Metadata } from "next"
import Link from "next/link"

import { FAQ_CATEGORIES } from "@/lib/content/faq"
import { getCompanyInfo } from "@/lib/db/settings"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/shared/page-header"
import { QuoteCTA } from "@/components/shared/quote-cta"

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers about renting, buying and custom-building commercial food trailers: pricing, deposits, delivery, insurance, driver requirements and equipment.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "Frequently Asked Questions",
    description:
      "Renting, pricing, deposits, delivery, insurance and custom manufacturing — answered.",
    url: "/faq",
  },
}

export default async function FaqPage() {
  const company = await getCompanyInfo()

  return (
    <>
      <PageHeader
        eyebrow="Help"
        title="Frequently asked questions"
        description="Renting, buying, building — the questions operators ask us most."
      />

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          {/* In-page category navigation */}
          <nav aria-label="FAQ categories" className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-3 text-sm font-semibold">Categories</p>
            <ul className="grid gap-1">
              {FAQ_CATEGORIES.map((category) => (
                <li key={category.id}>
                  <a
                    href={`#${category.id}`}
                    className="block rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {category.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            {FAQ_CATEGORIES.map((category) => (
              <section
                key={category.id}
                id={category.id}
                className="mb-10 scroll-mt-28"
              >
                <h2 className="text-xl font-semibold">{category.name}</h2>
                <Accordion type="single" collapsible className="mt-3">
                  {category.items.map((item, index) => (
                    <AccordionItem
                      key={item.question}
                      value={`${category.id}-${index}`}
                    >
                      <AccordionTrigger className="text-left">
                        {item.question}
                      </AccordionTrigger>
                      <AccordionContent className="leading-relaxed text-muted-foreground">
                        {item.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
            ))}

            <div className="rounded-lg border bg-muted/40 p-6">
              <h2 className="font-semibold">Still have a question?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                We answer every inquiry within one business day.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/contact">Contact us</Link>
                </Button>
                {company.phone && (
                  <Button variant="outline" asChild>
                    <a href={`tel:${company.phone.replace(/[^0-9+]/g, "")}`}>
                      Call {company.phone}
                    </a>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <QuoteCTA
        title="Ready when you are"
        description="Browse the fleet, or tell us what you need and we'll put a quote together."
        secondaryLabel="Browse Trailers"
        secondaryHref="/rentals"
      />
    </>
  )
}
