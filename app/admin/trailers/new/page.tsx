import type { Metadata } from "next"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { TrailerForm } from "@/components/trailers/trailer-form"

import { createTrailer } from "../actions"

export const metadata: Metadata = { title: "New Trailer" }

export default async function NewTrailerPage() {
  await requirePermission("trailers.create")

  const supabase = await createClient()
  const [{ data: locations }, { data: categories }] = await Promise.all([
    supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
    supabase.from("trailer_categories").select("id, name").eq("is_active", true).order("sort_order"),
  ])

  return (
    <>
      <AdminPageHeader
        title="New trailer"
        breadcrumb={[{ name: "Trailers", href: "/admin/trailers" }]}
      />
      <TrailerForm
        action={createTrailer}
        locations={locations ?? []}
        categories={categories ?? []}
        submitLabel="Create trailer"
        cancelHref="/admin/trailers"
      />
    </>
  )
}
