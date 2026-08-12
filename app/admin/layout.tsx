import type { Metadata } from "next"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { AdminShell } from "@/components/admin/admin-shell"

export const metadata: Metadata = {
  title: {
    default: "Admin",
    template: "%s | Admin",
  },
  robots: { index: false, follow: false },
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Server-side gate — middleware only checks authentication, this checks
  // that the user is actually admin-capable.
  const { user, permissions } = await requirePermission("admin.access")

  const supabase = await createClient()
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name, email")
    .eq("id", user.id)
    .maybeSingle()

  const userName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    user.email ||
    "User"

  return (
    <AdminShell
      permissions={[...permissions]}
      userName={userName}
      userEmail={profile?.email ?? user.email ?? ""}
    >
      {children}
    </AdminShell>
  )
}
