/**
 * Post-authentication redirect targets arrive from query strings and hidden
 * form fields, so they are attacker-controlled. Only same-origin absolute
 * paths are allowed — anything else would let a crafted sign-in link bounce a
 * freshly authenticated user onto another site.
 *
 * Shared by the login action and the /auth/callback route so the two cannot
 * drift apart.
 */
export function safeRedirectPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null

  const path = raw.trim()
  if (path === "") return null

  // Must be root-relative. "//host" and "/\host" are protocol-relative URLs
  // that browsers treat as pointing at another origin.
  if (!path.startsWith("/")) return null
  if (path.startsWith("//") || path.startsWith("/\\")) return null

  // A backslash anywhere can be normalised by the browser into a path or
  // authority separator, and control characters can truncate the value.
  if (path.includes("\\")) return null
  for (const character of path) {
    const code = character.charCodeAt(0)
    if (code < 0x20 || code === 0x7f) return null
  }

  return path
}

/** Same rule, with a fallback for callers that always need a destination. */
export function safeRedirectPathOr(raw: unknown, fallback: string): string {
  return safeRedirectPath(raw) ?? fallback
}
