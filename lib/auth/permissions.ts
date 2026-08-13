import "server-only"

import { cache } from "react"
import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"

export type PermissionCode =
  | "admin.access"
  | "customers.view"
  | "customers.create"
  | "customers.edit"
  | "trailers.view"
  | "trailers.create"
  | "trailers.edit"
  | "quotes.view"
  | "quotes.edit"
  | "leads.view"
  | "leads.edit"
  | "pricing.view"
  | "pricing.edit"
  | "settings.view"
  | "settings.edit"
  // Phase 2: rental engine
  | "reservations.view"
  | "reservations.create"
  | "reservations.edit"
  | "reservations.approve"
  | "reservations.cancel"
  | "rentals.view"
  | "rentals.create"
  | "rentals.edit"
  | "rentals.approve"
  | "rentals.cancel"
  | "rentals.extend"
  | "documents.view"
  | "documents.verify"
  | "documents.reject"
  | "deposits.view"
  | "deposits.edit"
  | "calendar.view"

/**
 * Current user + their permission set, resolved once per request.
 * Permissions come from user_roles -> role_permissions -> permissions.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { user: null, permissions: new Set<string>() }
  }

  const { data: permRows } = await supabase.rpc("get_my_permissions")

  const permissions = new Set<string>(
    (permRows ?? []).map((code) => String(code))
  )

  return { user, permissions }
})

export async function hasPermission(code: PermissionCode): Promise<boolean> {
  const { permissions } = await getCurrentUser()
  return permissions.has(code)
}

/**
 * Server-side gate for pages and actions. Redirects unauthenticated users to
 * login and unauthorized users to the home page.
 */
export async function requirePermission(code: PermissionCode) {
  const { user, permissions } = await getCurrentUser()

  if (!user) {
    redirect("/auth/login")
  }
  if (!permissions.has(code)) {
    redirect("/")
  }

  return { user, permissions }
}

/** Variant for server actions: throws instead of redirecting. */
export async function assertPermission(code: PermissionCode) {
  const { user, permissions } = await getCurrentUser()

  if (!user || !permissions.has(code)) {
    throw new Error("You do not have permission to perform this action.")
  }

  return { user, permissions }
}
