import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Landmark, MapPin, Phone } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { formatCurrency } from "@/lib/utils/format"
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
import { FeatureList } from "@/components/trailers/feature-list"
import { TrailerCard } from "@/components/trailers/trailer-card"
import { TrailerGallery } from "@/components/trailers/trailer-gallery"
import { TrailerSpecifications } from "@/components/trailers/trailer-specifications"
import type { PublicTrailerCard } from "@/lib/db/catalog"

const TRAILER_SELECT =
  "*, trailer_categories(id, name, slug), locations!trailers_location_id_fkey(name, city, state), trailer_photos(*), trailer_equipment(*), trailer_feature_assignments(value, notes, trailer_features(id, name, slug, category))"

const CARD_SELECT =
  "*, trailer_categories(id, name, slug), trailer_photos(*), trailer_feature_assignments(value, trailer_features(id, name))"

async function getSaleTrailer(slug: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from("trailers")
    .select(TRAILER_SELECT)
    .eq("slug", slug)
    .eq("website_visible", true)
    .eq("sale_enabled", true)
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
  const trailer = await getSaleTrailer(slug)

  if (!trailer) return { title: "Trailer not found" }

  const identity = [trailer.model_year, trailer.manufacturer, trailer.model]
    .filter(Boolean)
    .join(" ")
  const description =
    trailer.short_description ??
    `${identity || trailer.name} for sale — a turnkey commercial food trailer, inspected and ready to operate.`

  const primaryPhoto =
    trailer.trailer_photos?.find((photo) => photo.is_primary) ??
    trailer.trailer_photos?.[0]

  return {
    title: `${trailer.name} — For Sale`,
    description,
    alternates: { canonical: `/sales/${trailer.slug}` },
    openGraph: {
      type: "website",
      title: `${trailer.name} — For Sale`,
      description,
      url: `/sales/${trailer.slug}`,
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

export default async function SaleTrailerPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const [trailer, company] = await Promise.all([
    getSaleTrailer(slug),
    getCompanyInfo(),
  ])

  if (!trailer) notFound()

  const supabase = await createClient()
  const { data: relatedRows } = await supabase
    .from("trailers")
    .select(CARD_SELECT)
    .eq("website_visible", true)
    .eq("sale_enabled", true)
    .is("deleted_at", null)
    .neq("id", trailer.id)
    .limit(3)

  const related = (relatedRows ?? []) as unknown as PublicTrailerCard[]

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

  const identity = [trailer.model_year, trailer.manufacturer, trailer.model]
    .filter(Boolean)
    .join(" · ")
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
            <Link href="/sales" className="hover:text-foreground">
              For Sale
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
              </div>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                {trailer.name}
              </h1>
              {identity && (
                <p className="mt-2 text-sm font-medium text-muted-foreground">
                  {identity}
                </p>
              )}
              {trailer.short_description && (
                <p className="mt-3 text-lg text-muted-foreground">
                  {trailer.short_description}
                </p>
              )}
              {locationLabel && (
                <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4" aria-hidden />
                  Located in {locationLabel}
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
                <CardTitle className="text-3xl">
                  {trailer.sale_price != null
                    ? formatCurrency(trailer.sale_price)
                    : "Price on request"}
                </CardTitle>
                <CardDescription>
                  Unit {trailer.unit_number}
                  {trailer.model_year ? ` · ${trailer.model_year}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-sm text-muted-foreground">
                  Price excludes tax, title and transport. Your written quote
                  confirms exactly what&apos;s included.
                </p>

                <Separator />

                <div className="grid gap-2">
                  <Button size="lg" asChild>
                    <Link href={`/quote?type=sale&trailer=${trailer.id}`}>
                      Request Purchase Quote
                    </Link>
                  </Button>
                  {company.phone && (
                    <Button variant="outline" asChild>
                      <a href={`tel:${company.phone.replace(/[^0-9+]/g, "")}`}>
                        <Phone className="mr-1 size-4" aria-hidden />
                        Call About This Trailer
                      </a>
                    </Button>
                  )}
                </div>

                <Separator />

                {/* Financing placeholder — no financing integration in Phase 1. */}
                <div className="rounded-lg border border-dashed bg-muted/40 p-4">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Landmark className="size-4 text-orange-600" aria-hidden />
                    Interested in financing?
                  </p>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    We work with equipment financing partners and can point you
                    in the right direction. Flag financing interest on your quote
                    request and we&apos;ll follow up with options.
                  </p>
                  <Button variant="outline" size="sm" className="mt-3" asChild>
                    <Link
                      href={`/quote?type=sale&trailer=${trailer.id}&financing=1`}
                    >
                      Ask About Financing
                    </Link>
                  </Button>
                  <p className="mt-2 text-xs text-muted-foreground">
                    We don&apos;t provide financing directly and applications
                    aren&apos;t handled on this site.
                  </p>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-16">
            <SectionHeading
              title="Other trailers for sale"
              description="More turnkey units currently in inventory."
            />
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <TrailerCard key={item.id} trailer={item} mode="sale" />
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  )
}
