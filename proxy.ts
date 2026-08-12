import { type NextRequest } from "next/server"

import { updateSession } from "@/lib/supabase/proxy"

/**
 * Next.js 16 renamed the `middleware` convention to `proxy`; the old filename
 * and export are deprecated. The runtime here is always Node.js.
 */
export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Run on everything except static assets so auth sessions stay fresh
     * and /admin + /portal are always gated.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
}
