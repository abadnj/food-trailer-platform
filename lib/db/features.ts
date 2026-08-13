import "server-only"

import { createClient } from "@/lib/supabase/server"

export interface PopularFeature {
  id: string
  name: string
  category: string
  /** How many website-visible trailers carry this feature. */
  trailerCount: number
}

/**
 * Features ranked by how many public trailers actually have them, so the
 * homepage advertises real fleet capability rather than a hard-coded list.
 *
 * RLS limits feature assignments to website-visible trailers for anonymous
 * visitors, so the counts already reflect only public inventory.
 */
export async function getPopularFeatures(limit = 12): Promise<PopularFeature[]> {
  const supabase = await createClient()

  // Count the assignments in the database rather than fetching every row and
  // counting in JS — the homepage is the most-requested page and this query
  // would otherwise grow with the whole fleet.
  const { data, error } = await supabase
    .from("trailer_features")
    .select("id, name, category, trailer_feature_assignments(count)")

  if (error) {
    console.error("Popular features query failed:", error.message)
    return []
  }

  return (data ?? [])
    .map((feature) => ({
      id: feature.id,
      name: feature.name,
      category: feature.category,
      // An embedded aggregate comes back as [{ count: n }].
      trailerCount:
        (feature.trailer_feature_assignments as unknown as { count: number }[])?.[0]
          ?.count ?? 0,
    }))
    .filter((feature) => feature.trailerCount > 0)
    .sort(
      (a, b) => b.trailerCount - a.trailerCount || a.name.localeCompare(b.name)
    )
    .slice(0, limit)
}
