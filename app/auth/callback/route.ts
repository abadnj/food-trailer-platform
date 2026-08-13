import { NextResponse } from "next/server"

import { createClient } from "@/lib/supabase/server"
import { safeRedirectPathOr } from "@/lib/auth/redirect"

/**
 * Handles Supabase auth redirects (email confirmation, magic links,
 * password recovery) by exchanging the code for a session.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const next = safeRedirectPathOr(searchParams.get("next"), "/")

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/auth/login?error=auth`)
}
