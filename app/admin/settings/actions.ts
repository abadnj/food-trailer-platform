"use server"

import { revalidatePath } from "next/cache"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { auditLog } from "@/lib/db/logging"
import type { Json } from "@/types/database"

export interface SettingsActionState {
  error?: string
  success?: string
}

/**
 * Saves one settings category. Values are stored as JSONB — numeric strings
 * become numbers, "true"/"false" become booleans, everything else a string.
 */
export async function updateSettings(
  category: string,
  _prev: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  await assertPermission("settings.edit")

  const supabase = await createClient()

  const { data: existing } = await supabase
    .from("system_settings")
    .select("id, key, value")
    .eq("category", category)

  if (!existing || existing.length === 0) {
    return { error: "No settings found for this category." }
  }

  const changes: { key: string; previous: Json; next: Json }[] = []

  for (const setting of existing) {
    const raw = formData.get(setting.key)
    if (raw === null) continue

    const next = coerce(String(raw))
    if (JSON.stringify(next) === JSON.stringify(setting.value)) continue

    const { error } = await supabase
      .from("system_settings")
      .update({ value: next })
      .eq("id", setting.id)

    if (error) {
      console.error("Setting update failed:", error.message)
      return { error: "We couldn't save these settings. Please try again." }
    }

    changes.push({ key: setting.key, previous: setting.value, next })
  }

  if (changes.length > 0) {
    await auditLog({
      action: "settings.changed",
      entityType: "system_settings",
      previousValues: Object.fromEntries(changes.map((c) => [c.key, c.previous])),
      newValues: Object.fromEntries(changes.map((c) => [c.key, c.next])),
    })
  }

  revalidatePath("/admin/settings")
  revalidatePath("/", "layout")

  return {
    success: changes.length > 0 ? "Settings saved." : "No changes to save.",
  }
}

function coerce(raw: string): Json {
  const trimmed = raw.trim()
  if (trimmed === "") return null
  if (trimmed === "true") return true
  if (trimmed === "false") return false
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)
  return trimmed
}
