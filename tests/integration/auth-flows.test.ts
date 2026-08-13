/**
 * Authentication flows executed against real Supabase Auth.
 *
 * The server actions are driven directly, with @/lib/supabase/server swapped
 * for a genuine anon-key client (no cookie jar), so sign-in, sign-out and
 * password changes really happen in the auth schema rather than being mocked.
 * next/navigation's redirect is captured so the destination can be asserted —
 * which is what makes the open-redirect cases meaningful.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"

import { createAdminClient } from "@/lib/supabase/admin"

const holder = vi.hoisted(() => ({
  client: null as unknown as SupabaseClient,
}))
const nav = vi.hoisted(() => ({ target: null as string | null }))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}))

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    nav.target = path
    const error = new Error("NEXT_REDIRECT")
    ;(error as Error & { digest?: string }).digest = `NEXT_REDIRECT;replace;${path}`
    throw error
  },
}))

vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}))

const {
  login,
  logout,
  signup,
  requestPasswordReset,
  updatePassword,
} = await import("@/lib/auth/actions")
const { safeRedirectPath, safeRedirectPathOr } = await import(
  "@/lib/auth/redirect"
)
const { GET: authCallback } = await import("@/app/auth/callback/route")

const admin = createAdminClient()
const stamp = process.hrtime.bigint().toString().slice(-9)

const PASSWORD = "Correct-Horse-9!"
const NEW_PASSWORD = "Battery-Staple-42!"
const email = `auth-flow-${stamp}@example.test`
let userId: string

function freshClient(): SupabaseClient {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
}

/** Runs an action that ends in redirect(), returning the captured target. */
async function captureRedirect(run: () => Promise<unknown>) {
  nav.target = null
  try {
    const state = await run()
    return { target: nav.target, state }
  } catch (error) {
    if (!(error as Error).message?.includes("NEXT_REDIRECT")) throw error
    return { target: nav.target, state: undefined }
  }
}

function form(entries: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(entries)) data.set(key, value)
  return data
}

beforeAll(async () => {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { first_name: "Auth", last_name: "Flow" },
  })
  if (error || !data.user) {
    throw new Error(
      `Could not create the auth fixture — is local Supabase running? (${error?.message})`
    )
  }
  userId = data.user.id
}, 40_000)

afterAll(async () => {
  if (userId) await admin.auth.admin.deleteUser(userId)
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("email", `signup-${stamp}@example.test`)
    .maybeSingle()
  if (data?.id) await admin.auth.admin.deleteUser(data.id)
})

beforeEach(() => {
  holder.client = freshClient()
})

describe("login", () => {
  it("signs a valid user in and lands them on the home page", async () => {
    const { target } = await captureRedirect(() =>
      login({}, form({ email, password: PASSWORD }))
    )

    expect(target).toBe("/")
    const { data } = await holder.client.auth.getUser()
    expect(data.user?.id).toBe(userId)
  })

  it("records the login timestamp on the profile", async () => {
    await captureRedirect(() => login({}, form({ email, password: PASSWORD })))

    const { data } = await admin
      .from("profiles")
      .select("last_login_at")
      .eq("id", userId)
      .single()
    expect(data?.last_login_at).not.toBeNull()
  })

  it("rejects a wrong password without revealing which field was wrong", async () => {
    const state = await login({}, form({ email, password: "not-the-password" }))

    expect(state.error).toBe("Invalid email or password.")
    const { data } = await holder.client.auth.getUser()
    expect(data.user).toBeNull()
  })

  it("gives an unknown email the same message as a wrong password", async () => {
    const state = await login(
      {},
      form({ email: `nobody-${stamp}@example.test`, password: PASSWORD })
    )
    expect(state.error).toBe("Invalid email or password.")
  })

  it("rejects a malformed email before touching the auth service", async () => {
    const state = await login({}, form({ email: "not-an-email", password: PASSWORD }))
    expect(state.error).toContain("valid email")
  })

  it("requires a password", async () => {
    const state = await login({}, form({ email, password: "" }))
    expect(state.error).toBeDefined()
  })

  it("honours a safe same-origin redirect target", async () => {
    const { target } = await captureRedirect(() =>
      login({}, form({ email, password: PASSWORD, redirect: "/admin/quotes" }))
    )
    expect(target).toBe("/admin/quotes")
  })

  it.each([
    ["//evil.example.com", "protocol-relative"],
    ["https://evil.example.com", "absolute URL"],
    ["http://evil.example.com/admin", "absolute URL with path"],
    ["/\\evil.example.com", "backslash authority"],
    ["evil.example.com", "bare host"],
    ["javascript:alert(1)", "javascript scheme"],
  ])("refuses the %s redirect (%s) and falls back home", async (payload) => {
    const { target } = await captureRedirect(() =>
      login({}, form({ email, password: PASSWORD, redirect: payload }))
    )
    expect(target).toBe("/")
  })
})

describe("logout", () => {
  it("ends the session and returns the visitor to the public site", async () => {
    await captureRedirect(() => login({}, form({ email, password: PASSWORD })))
    expect((await holder.client.auth.getUser()).data.user?.id).toBe(userId)

    const { target } = await captureRedirect(() => logout())

    expect(target).toBe("/")
    expect((await holder.client.auth.getUser()).data.user).toBeNull()
  })
})

describe("signup", () => {
  it("rejects mismatched confirmations", async () => {
    const state = await signup(
      {},
      form({
        firstName: "A",
        lastName: "B",
        email: `mismatch-${stamp}@example.test`,
        password: "long-enough-1",
        confirmPassword: "different-1",
      })
    )
    expect(state.error).toBe("Passwords do not match.")
  })

  it("rejects a password under eight characters", async () => {
    const state = await signup(
      {},
      form({
        firstName: "A",
        lastName: "B",
        email: `short-${stamp}@example.test`,
        password: "abc123",
        confirmPassword: "abc123",
      })
    )
    expect(state.error).toContain("at least 8 characters")
  })

  it("requires a first and last name", async () => {
    const state = await signup(
      {},
      form({
        firstName: "",
        lastName: "",
        email: `noname-${stamp}@example.test`,
        password: "long-enough-1",
        confirmPassword: "long-enough-1",
      })
    )
    expect(state.error).toBeDefined()
  })

  it("creates the account and its profile, and never auto-grants a role", async () => {
    const newEmail = `signup-${stamp}@example.test`
    const state = await signup(
      {},
      form({
        firstName: "New",
        lastName: "Visitor",
        email: newEmail,
        password: "long-enough-1",
        confirmPassword: "long-enough-1",
      })
    )

    expect(state.error).toBeUndefined()
    expect(state.success).toContain("Check your email")

    const { data: profile } = await admin
      .from("profiles")
      .select("id, email, first_name")
      .eq("email", newEmail)
      .maybeSingle()
    expect(profile?.first_name).toBe("New")

    const { data: roles } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", profile!.id)
    expect(roles ?? []).toHaveLength(0)
  })
})

describe("password reset request", () => {
  it("returns the same message for a known and an unknown address", async () => {
    const known = await requestPasswordReset({}, form({ email }))
    const unknown = await requestPasswordReset(
      {},
      form({ email: `ghost-${stamp}@example.test` })
    )

    expect(known.success).toBe(unknown.success)
    expect(known.error).toBeUndefined()
    expect(unknown.error).toBeUndefined()
  })

  it("still validates the email format", async () => {
    const state = await requestPasswordReset({}, form({ email: "bad" }))
    expect(state.error).toContain("valid email")
  })
})

describe("password update", () => {
  it("refuses without a recovery session", async () => {
    const state = await updatePassword(
      {},
      form({ password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD })
    )
    expect(state.error).toContain("expired")
  })

  it("rejects mismatched confirmations even with a session", async () => {
    await captureRedirect(() => login({}, form({ email, password: PASSWORD })))
    const state = await updatePassword(
      {},
      form({ password: NEW_PASSWORD, confirmPassword: "something-else-1" })
    )
    expect(state.error).toBe("Passwords do not match.")
  })

  it("changes the password, and the old one stops working", async () => {
    await captureRedirect(() => login({}, form({ email, password: PASSWORD })))

    const { target } = await captureRedirect(() =>
      updatePassword(
        {},
        form({ password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD })
      )
    )
    expect(target).toBe("/")

    holder.client = freshClient()
    const withOld = await login({}, form({ email, password: PASSWORD }))
    expect(withOld.error).toBe("Invalid email or password.")

    holder.client = freshClient()
    const { target: newTarget } = await captureRedirect(() =>
      login({}, form({ email, password: NEW_PASSWORD }))
    )
    expect(newTarget).toBe("/")

    // Restore so ordering between tests cannot matter.
    await admin.auth.admin.updateUserById(userId, { password: PASSWORD })
  })
})

describe("redirect sanitisation", () => {
  it("keeps ordinary application paths", () => {
    for (const path of ["/", "/admin", "/rentals/food-trailer-1", "/a?b=c#d"]) {
      expect(safeRedirectPath(path)).toBe(path)
    }
  })

  it("keeps hyphenated paths, which a naive filter would drop", () => {
    expect(safeRedirectPath("/rental-requirements")).toBe("/rental-requirements")
  })

  it("rejects every off-origin form", () => {
    for (const path of [
      "//evil.example.com",
      "/\\evil.example.com",
      "https://evil.example.com",
      "evil.example.com",
      "javascript:alert(1)",
      "",
      "   ",
    ]) {
      expect(safeRedirectPath(path)).toBeNull()
    }
  })

  it("rejects embedded control characters", () => {
    expect(safeRedirectPath("/ok\nSet-Cookie: x=1")).toBeNull()
    expect(safeRedirectPath(`/ok${String.fromCharCode(0)}`)).toBeNull()
  })

  it("rejects non-string input", () => {
    expect(safeRedirectPath(undefined)).toBeNull()
    expect(safeRedirectPath(null)).toBeNull()
    expect(safeRedirectPath(42)).toBeNull()
  })

  it("falls back when the value is unusable", () => {
    expect(safeRedirectPathOr("//evil.example.com", "/")).toBe("/")
    expect(safeRedirectPathOr("/portal", "/")).toBe("/portal")
  })
})

describe("auth callback route", () => {
  it("sends a codeless request to login with a generic error", async () => {
    const response = await authCallback(
      new Request("http://localhost:3000/auth/callback")
    )
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/auth/login?error=auth"
    )
  })

  it("does not bounce to an external host supplied as next", async () => {
    const response = await authCallback(
      new Request(
        "http://localhost:3000/auth/callback?next=https://evil.example.com"
      )
    )
    const location = response.headers.get("location") ?? ""
    expect(location.startsWith("http://localhost:3000/")).toBe(true)
    expect(location).not.toContain("evil.example.com")
  })

  it("rejects an invalid code rather than trusting it", async () => {
    const response = await authCallback(
      new Request("http://localhost:3000/auth/callback?code=not-a-real-code")
    )
    expect(response.headers.get("location")).toContain("/auth/login?error=auth")
  })
})
