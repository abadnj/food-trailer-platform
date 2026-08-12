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

  const { data, error } = await supabase
    .from("trailer_features")
    .select("id, name, category, trailer_feature_assignments(trailer_id)")

  if (error) {
    console.error("Popular features query failed:", error.message)
    return []
  }

  return (data ?? [])
    .map((feature) => ({
      id: feature.id,
      name: feature.name,
      category: feature.category,
      trailerCount: feature.trailer_feature_assignments?.length ?? 0,
    }))
    .filter((feature) => feature.trailerCount > 0)
    .sort(
      (a, b) => b.trailerCount - a.trailerCount || a.name.localeCompare(b.name)
    )
    .slice(0, limit)
}
