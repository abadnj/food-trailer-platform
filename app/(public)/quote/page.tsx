import { Suspense } from "react"
import type { Metadata } from "next"

import { createClient } from "@/lib/supabase/server"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/shared/page-header"

import { QuoteForm } from "./quote-form"

export const metadata: Metadata = {
  title: "Request a Quote",
  description:
    "Request a quote for a food trailer rental, purchase or custom build. We respond within one business day.",
  alternates: { canonical: "/quote" },
}

export default async function QuotePage() {
  const supabase = await createClient()
  const { data: trailers } = await supabase
    .from("trailers")
    .select("id, name, rental_enabled, sale_enabled")
    .eq("website_visible", true)
    .is("deleted_at", null)
    .or("rental_enabled.eq.true,sale_enabled.eq.true")
    .order("name")

  return (
    <>
      <PageHeader
        eyebrow="Quotes"
        title="Request a quote"
        description="Tell us what you need — rental, purchase or custom build — and we'll get back to you within one business day."
      />
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Suspense fallback={<Skeleton className="h-[600px] w-full" />}>
          <QuoteForm trailers={trailers ?? []} />
        </Suspense>
      </div>
    </>
  )
}
