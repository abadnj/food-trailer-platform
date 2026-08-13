import "server-only"

import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import type { Json } from "@/types/database"

/** Shape the jsonb log columns accept, per the generated database types. */
type JsonObject = { [key: string]: Json | undefined }

/**
 * Writes an audit log entry as the current authenticated user.
 * Audit failures are logged but never break the business operation.
 */
export async function auditLog(entry: {
  action: string
  entityType: string
  entityId?: string | null
  previousValues?: JsonObject | null
  newValues?: JsonObject | null
}) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { error } = await supabase.from("audit_logs").insert({
      user_id: user?.id ?? null,
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId ?? null,
      previous_values: entry.previousValues ?? null,
      new_values: entry.newValues ?? null,
    })
    if (error) console.error("audit_logs insert failed:", error.message)
  } catch (err) {
    console.error("audit_logs insert failed:", err)
  }
}

/** Writes a human-readable activity timeline entry as the current user. */
export async function activityLog(entry: {
  entityType: string
  entityId: string
  activityType: string
  description: string
  metadata?: JsonObject
}) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    const { error } = await supabase.from("activity_logs").insert({
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      activity_type: entry.activityType,
      description: entry.description,
      user_id: user?.id ?? null,
      metadata: entry.metadata ?? {},
    })
    if (error) console.error("activity_logs insert failed:", error.message)
  } catch (err) {
    console.error("activity_logs insert failed:", err)
  }
}

/**
 * System-context variants for anonymous/public flows (quote submissions),
 * written with the service role.
 */
export async function systemActivityLog(entry: {
  entityType: string
  entityId: string
  activityType: string
  description: string
  metadata?: JsonObject
}) {
  try {
    const admin = createAdminClient()
    const { error } = await admin.from("activity_logs").insert({
      entity_type: entry.entityType,
      entity_id: entry.entityId,
      activity_type: entry.activityType,
      description: entry.description,
      user_id: null,
      metadata: entry.metadata ?? {},
    })
    if (error) console.error("activity_logs insert failed:", error.message)
  } catch (err) {
    console.error("activity_logs insert failed:", err)
  }
}
