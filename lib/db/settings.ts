import "server-only"

import { cache } from "react"

import { createClient } from "@/lib/supabase/server"

/** Public settings (is_public = true), cached per request. */
export const getPublicSettings = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase
    .from("system_settings")
    .select("key, value")
    .eq("is_public", true)

  const settings: Record<string, unknown> = {}
  for (const row of data ?? []) {
    settings[row.key] = row.value
  }
  return settings
})

export async function getPublicSetting<T>(key: string, fallback: T): Promise<T> {
  const settings = await getPublicSettings()
  return (settings[key] as T) ?? fallback
}

export const getCompanyInfo = cache(async () => {
  const settings = await getPublicSettings()
  return {
    name: (settings.company_name as string) ?? "Lone Star Food Trailers",
    phone: (settings.company_phone as string) ?? "",
    email: (settings.company_email as string) ?? "",
  }
})
