import type { NextConfig } from "next"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

/** True when Supabase is the local CLI stack rather than a hosted project. */
const isLocalSupabase = Boolean(
  supabaseUrl && /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|\/|$)/.test(supabaseUrl)
)

/**
 * Trailer photos live in Supabase Storage, so that host has to be allow-listed
 * before next/image will optimize them. The pattern is derived from
 * NEXT_PUBLIC_SUPABASE_URL so local, staging and production each allow only
 * their own project's bucket rather than any remote host.
 */
function supabaseImagePattern() {
  if (!supabaseUrl) return []

  try {
    const url = new URL(supabaseUrl)
    return [
      {
        protocol: url.protocol.replace(":", "") as "http" | "https",
        hostname: url.hostname,
        port: url.port,
        pathname: "/storage/v1/object/public/**",
        search: "",
      },
    ]
  } catch {
    return []
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: supabaseImagePattern(),

    // Next.js 16 blocks optimizing images served from local IP addresses as an
    // SSRF guard. The local Supabase stack runs on 127.0.0.1, so the guard has
    // to be lifted to develop against it — but only then. A hosted Supabase
    // project resolves to a public hostname and never takes this branch, so
    // the protection stays intact in staging and production.
    dangerouslyAllowLocalIP: isLocalSupabase,
  },
}

export default nextConfig
