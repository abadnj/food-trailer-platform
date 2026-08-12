import type { MetadataRoute } from "next"

import { createPublicClient } from "@/lib/supabase/public"

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    { path: "", priority: 1.0, changeFrequency: "weekly" as const },
    { path: "/rentals", priority: 0.9, changeFrequency: "daily" as const },
    { path: "/sales", priority: 0.9, changeFrequency: "daily" as const },
    { path: "/custom-builds", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/quote", priority: 0.8, changeFrequency: "monthly" as const },
    { path: "/contact", priority: 0.7, changeFrequency: "monthly" as const },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" as const },
    { path: "/faq", priority: 0.6, changeFrequency: "monthly" as const },
    { path: "/rental-requirements", priority: 0.5, changeFrequency: "monthly" as const },
    { path: "/insurance-requirements", priority: 0.5, changeFrequency: "monthly" as const },
    { path: "/delivery-areas", priority: 0.5, changeFrequency: "monthly" as const },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" as const },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" as const },
  ]

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${siteUrl}${route.path}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  try {
    const supabase = createPublicClient()
    const { data: trailers } = await supabase
      .from("trailers")
      .select("slug, rental_enabled, sale_enabled, updated_at")
      .eq("website_visible", true)
      .is("deleted_at", null)

    for (const trailer of trailers ?? []) {
      if (trailer.rental_enabled) {
        entries.push({
          url: `${siteUrl}/rentals/${trailer.slug}`,
          lastModified: new Date(trailer.updated_at),
          changeFrequency: "weekly",
          priority: 0.8,
        })
      }
      if (trailer.sale_enabled) {
        entries.push({
          url: `${siteUrl}/sales/${trailer.slug}`,
          lastModified: new Date(trailer.updated_at),
          changeFrequency: "weekly",
          priority: 0.8,
        })
      }
    }
  } catch (err) {
    console.error("Sitemap trailer query failed:", err)
  }

  return entries
}
