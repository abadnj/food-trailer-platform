import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { MapPin, Phone } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { trailerImageUrl } from "@/lib/utils/images"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { SectionHeading } from "@/components/shared/section-heading"
import { AvailabilityChecker } from "@/components/trailers/availability-checker"
import { AvailabilityIndicator } from "@/components/trailers/availability-indicator"
import { FeatureList } from "@/components/trailers/feature-list"
import { PricingDisplay } from "@/components/trailers/pricing-display"
import { TrailerCard } from "@/components/trailers/trailer-card"
import { TrailerGallery } from "@/components/trailers/trailer-gallery"
import { TrailerSpecifications } from "@/components/trailers/trailer-specifications"
import type { PublicTrailerCard } from "@/lib/db/catalog"

const TRAILER_SELECT =
  "*, trailer_categories(id, name, slug), locations!trailers_location_id_fkey(name, city, state), trailer_photos(*), trailer_equipment(*), trailer_feature_assignments(value, notes, trailer_features(id, name, slug, category))"

const CARD_SELECT =
  "*, trailer_categories(id, name, slug), trailer_photos(*), trailer_feature_assignments(value, trailer_features(id, name))"

async function getRentalTrailer(slug: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from("trailers")
    .select(TRAILER_SELECT)
    .eq("slug", slug)
    .eq("website_visible", true)
    .eq("rental_enabled", true)
    .is("deleted_at", null)
    .maybeSingle()
  return data
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const trailer = await getRentalTrailer(slug)

  if (!trailer) return { title: "Trailer not found" }

  const size = trailer.length ? `${Number(trailer.length)} ft ` : ""
  const description =
    trailer.short_description ??
    `Rent ${trailer.name}, a ${size}fully equipped commercial food trailer available for daily, weekly and monthly rental.`

  const primaryPhoto =
    trailer.trailer_photos?.find((photo) => photo.is_primary) ??
    trailer.trailer_photos?.[0]

  return {
    title: trailer.name,
    description,
    alternates: { canonical: `/rentals/${trailer.slug}` },
    openGraph: {
      type: "website",
      title: trailer.name,
      description,
      url: `/rentals/${trailer.slug}`,
      images: primaryPhoto
        ? [
            {
              url: trailerImageUrl(primaryPhoto.storage_path),
              alt: primaryPhoto.alt_text ?? trailer.name,
            },
          ]
        : undefined,
    },
  }
}

export default async function RentalTrailerPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [trailer, company] = await Promise.all([
    getRentalTrailer(slug),
    getCompanyInfo(),
  ])

  if (!trailer) notFound()

  const supabase = await createClient()

  // Prefer same-category trailers, then fall back to any other rental unit so
  // the section isn't empty for a one-off category.
  let related: PublicTrailerCard[] = []
  if (trailer.trailer_category_id) {
    const { data } = await supabase
      .from("trailers")
      .select(CARD_SELECT)
      .eq("website_visible", true)
      .eq("rental_enabled", true)
      .is("deleted_at", null)
      .eq("trailer_category_id", trailer.trailer_category_id)
      .neq("id", trailer.id)
      .limit(3)
    related = (data ?? []) as unknown as PublicTrailerCard[]
  }
  if (related.length === 0) {
    const { data } = await supabase
      .from("trailers")
      .select(CARD_SELECT)
      .eq("website_visible", true)
      .eq("rental_enabled", true)
      .is("deleted_at", null)
      .neq("id", trailer.id)
      .limit(3)
    related = (data ?? []) as unknown as PublicTrailerCard[]
  }

  const features = (trailer.trailer_feature_assignments ?? [])
    .map((assignment) => ({
      id: assignment.trailer_features?.id ?? "",
      name: assignment.trailer_features?.name ?? "",
      value: assignment.value,
    }))
    .filter((feature) => feature.id && feature.name)

  const equipment = (trailer.trailer_equipment ?? []).filter(
    (item) => item.is_active
  )

  const categoryHref = trailer.trailer_category_id
    ? `/rentals?category=${trailer.trailer_category_id}`
    : "/rentals"

  const locationLabel = [trailer.locations?.city, trailer.locations?.state]
    .filter(Boolean)
    .join(", ")

  return (
    <>
      <nav
        className="mx-auto max-w-7xl px-4 pt-6 text-sm text-muted-foreground sm:px-6 lg:px-8"
        aria-label="Breadcrumb"
      >
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-foreground">
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href="/rentals" className="hover:text-foreground">
              Rentals
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li aria-current="page" className="text-foreground">
            {trailer.name}
          </li>
        </ol>
      </nav>

      <article className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="min-w-0 space-y-10">
            <TrailerGallery
              photos={trailer.trailer_photos ?? []}
              trailerName={trailer.name}
            />

            <header>
              <div className="flex flex-wrap items-center gap-2">
                {trailer.featured && <Badge>Featured</Badge>}
                {trailer.trailer_categories && (
                  <Badge variant="secondary">
                    {trailer.trailer_categories.name}
                  </Badge>
                )}
                <AvailabilityIndicator status={trailer.status} />
              </div>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                {trailer.name}
              </h1>
              {trailer.short_description && (
                <p className="mt-3 text-lg text-muted-foreground">
                  {trailer.short_description}
                </p>
              )}
              {locationLabel && (
                <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4" aria-hidden />
                  Available from {locationLabel}
                </p>
              )}
            </header>

            {trailer.description && (
              <section>
                <h2 className="text-xl font-semibold">About this trailer</h2>
                <p className="mt-3 leading-relaxed text-muted-foreground">
                  {trailer.description}
                </p>
              </section>
            )}

            {features.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold">Features</h2>
                <FeatureList features={features} className="mt-4" />
              </section>
            )}

            {equipment.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold">Equipment included</h2>
                <div className="mt-4 overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <caption className="sr-only">
                      Equipment included with {trailer.name}
                    </caption>
                    <thead className="bg-muted/60 text-left">
                      <tr>
                        <th scope="col" className="p-3 font-medium">
                          Item
                        </th>
                        <th scope="col" className="p-3 font-medium">
                          Make / model
                        </th>
                        <th scope="col" className="p-3 font-medium">
                          Qty
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {equipment.map((item) => (
                        <tr key={item.id}>
                          <th scope="row" className="p-3 text-left font-medium">
                            {item.name}
                          </th>
                          <td className="p-3 text-muted-foreground">
                            {[item.manufacturer, item.model]
                              .filter(Boolean)
                              .join(" ") || "—"}
                          </td>
                          <td className="p-3">{item.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section>
              <h2 className="text-xl font-semibold">Specifications</h2>
              <div className="mt-4">
                <TrailerSpecifications trailer={trailer} />
              </div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl">
                  {trailer.daily_rate != null ? (
                    <>
                      {new Intl.NumberFormat("en-US", {
                        style: "currency",
                        currency: "USD",
                        maximumFractionDigits: 0,
                      }).format(Number(trailer.daily_rate))}
                      <span className="text-base font-normal text-muted-foreground">
                        {" "}
                        / day
                      </span>
                    </>
                  ) : (
                    "Rates on request"
                  )}
                </CardTitle>
                <CardDescription>
                  {trailer.minimum_rental_days}-day minimum rental
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <PricingDisplay rates={trailer} variant="detail" />

                <Separator />

                <div id="availability" className="scroll-mt-28">
                  <h2 className="mb-3 font-semibold">Check availability</h2>
                  <AvailabilityChecker
                    trailerId={trailer.id}
                    trailerSlug={trailer.slug}
                    minimumRentalDays={trailer.minimum_rental_days}
                    categoryHref={categoryHref}
                    // Only offer to hold dates on inventory that is genuinely
                    // rentable right now. The reservation RPC enforces the same
                    // conditions, so this only avoids offering a doomed action.
                    canReserve={
                      trailer.rental_enabled &&
                      trailer.website_visible &&
                      trailer.status === "available"
                    }
                  />
                </div>

                <Separator />

                <div className="grid gap-2">
                  <Button size="lg" asChild>
                    <Link href={`/quote?type=rental&trailer=${trailer.id}`}>
                      Request Quote
                    </Link>
                  </Button>
                  {company.phone && (
                    <Button variant="outline" asChild>
                      <a href={`tel:${company.phone.replace(/[^0-9+]/g, "")}`}>
                        <Phone className="mr-1 size-4" aria-hidden />
                        Call {company.phone}
                      </a>
                    </Button>
                  )}
                  <Button variant="ghost" asChild>
                    <Link href={`/contact?trailer=${trailer.slug}`}>
                      Ask a Question
                    </Link>
                  </Button>
                </div>

                <p className="text-xs text-muted-foreground">
                  Rates shown are published list rates. Your written quote
                  confirms the final total.
                </p>
              </CardContent>
            </Card>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-16">
            <SectionHeading
              title="Similar trailers"
              description="Other units that may suit the same kind of service."
            />
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <TrailerCard key={item.id} trailer={item} mode="rental" />
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  )
}
