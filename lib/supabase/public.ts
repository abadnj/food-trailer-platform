import { createClient as createSupabaseClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"

/**
 * Anonymous, cookie-free client for public data that has no user context —
 * the sitemap, for example.
 *
 * The cookie-bound server client (`lib/supabase/server`) opts a route into
 * dynamic rendering, which prevents the sitemap from being generated at build
 * time. This client carries no session, so RLS applies the same anon policies
 * used for the public website.
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}
