import "server-only"

import { createClient } from "@/lib/supabase/server"
import type { ActivityEntry } from "@/components/admin/activity-timeline"

/**
 * Loads the activity timeline for one entity, resolving actor names from
 * profiles in a second query.
 *
 * activity_logs.user_id points at auth.users, which isn't directly joinable
 * from the API, so the names are fetched separately and merged — one extra
 * round trip rather than an unresolvable embed.
 */
export async function getActivityTimeline(
  entityType: string,
  entityId: string,
  limit = 50
): Promise<ActivityEntry[]> {
  const supabase = await createClient()

  const { data: rows, error } = await supabase
    .from("activity_logs")
    .select("id, activity_type, description, created_at, user_id, metadata")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) {
    console.error("Activity timeline query failed:", error.message)
    return []
  }

  const userIds = [
    ...new Set((rows ?? []).map((row) => row.user_id).filter(Boolean)),
  ] as string[]

  const names = new Map<string, string>()
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, email")
      .in("id", userIds)

    for (const profile of profiles ?? []) {
      const name =
        [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
        profile.email ||
        "Unknown user"
      names.set(profile.id, name)
    }
  }

  return (rows ?? []).map((row) => ({
    id: row.id,
    activity_type: row.activity_type,
    description: row.description,
    created_at: row.created_at,
    actorName: row.user_id ? (names.get(row.user_id) ?? null) : "System",
    metadata:
      row.metadata && Object.keys(row.metadata as object).length > 0
        ? (row.metadata as Record<string, unknown>)
        : null,
  }))
}
