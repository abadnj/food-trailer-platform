import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Check, Phone } from "lucide-react"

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
import { TrailerCard } from "@/components/trailers/trailer-card"
import { TrailerGallery } from "@/components/trailers/trailer-gallery"
import { TrailerSpecs } from "@/components/trailers/trailer-specs"
import type { TrailerWithRelations } from "@/types/domain"

const TRAILER_SELECT =
  "*, trailer_categories(id, name, slug), trailer_photos(*), trailer_equipment(*), trailer_feature_assignments(value, notes, trailer_features(id, name, slug, category))"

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

  const description =
    trailer.short_description ??
    `${trailer.name} for sale — a turnkey food trailer, inspected and ready to operate.`

  const primaryPhoto = trailer.trailer_photos?.find((p) => p.is_primary)

  return {
    title: `${trailer.name} — For Sale`,
    description,
    alternates: { canonical: `/sales/${trailer.slug}` },
    openGraph: {
      title: `${trailer.name} — For Sale`,
      description,
      url: `/sales/${trailer.slug}`,
      images: primaryPhoto
        ? [{ url: trailerImageUrl(primaryPhoto.storage_path) }]
        : undefined,
    },
  }
}

export default async function SaleTrailerDetailPage({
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
  const { data: related } = await supabase
    .from("trailers")
    .select("*, trailer_categories(id, name, slug), trailer_photos(*)")
    .eq("website_visible", true)
    .eq("sale_enabled", true)
    .is("deleted_at", null)
    .neq("id", trailer.id)
    .limit(3)

  const features = (trailer.trailer_feature_assignments ?? [])
    .map((a) => ({ ...a.trailer_features, value: a.value }))
    .filter((f) => f.id)
  const equipment = (trailer.trailer_equipment ?? []).filter((e) => e.is_active)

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
          <li className="text-foreground">{trailer.name}</li>
        </ol>
      </nav>

      <article className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="space-y-10">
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
              {trailer.short_description && (
                <p className="mt-3 text-lg text-muted-foreground">
                  {trailer.short_description}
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
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {features.map((feature) => (
                    <li key={feature.id} className="flex items-start gap-2 text-sm">
                      <Check className="mt-0.5 size-4 shrink-0 text-orange-600" aria-hidden />
                      <span>
                        {feature.name}
                        {feature.value && (
                          <span className="text-muted-foreground"> — {feature.value}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {equipment.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold">Equipment included</h2>
                <div className="mt-4 overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/60 text-left">
                      <tr>
                        <th className="p-3 font-medium">Item</th>
                        <th className="p-3 font-medium">Make / model</th>
                        <th className="p-3 font-medium">Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {equipment.map((item) => (
                        <tr key={item.id}>
                          <td className="p-3 font-medium">{item.name}</td>
                          <td className="p-3 text-muted-foreground">
                            {[item.manufacturer, item.model].filter(Boolean).join(" ") || "—"}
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
                <TrailerSpecs trailer={trailer} />
              </div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Card>
              <CardHeader>
                <CardTitle className="text-3xl">
                  {formatCurrency(trailer.sale_price)}
                </CardTitle>
                <CardDescription>
                  Unit {trailer.unit_number}
                  {trailer.model_year ? ` · ${trailer.model_year}` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-sm text-muted-foreground">
                  Price does not include tax, title or transport. Financing
                  referrals available — mention it in your quote request.
                </p>

                <Separator />

                <div className="grid gap-2">
                  <Button size="lg" asChild>
                    <Link href={`/quote?type=sale&trailer=${trailer.id}`}>
                      Request purchase quote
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
                      Ask a question
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>

        {related && related.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold tracking-tight">
              Other trailers for sale
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {(related as TrailerWithRelations[]).map((item) => (
                <TrailerCard key={item.id} trailer={item} mode="sale" />
              ))}
            </div>
          </section>
        )}
      </article>
    </>
  )
}
