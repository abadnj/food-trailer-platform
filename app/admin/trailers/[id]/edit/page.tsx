import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { TrailerForm } from "@/components/trailers/trailer-form"

import { updateTrailer } from "../../actions"

export const metadata: Metadata = { title: "Edit Trailer" }

export default async function EditTrailerPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trailers.edit")
  const { id } = await params

  const supabase = await createClient()
  const [{ data: trailer }, { data: locations }, { data: categories }] =
    await Promise.all([
      supabase
        .from("trailers")
        .select("*")
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle(),
      supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
      supabase
        .from("trailer_categories")
        .select("id, name")
        .eq("is_active", true)
        .order("sort_order"),
    ])

  if (!trailer) notFound()

  return (
    <>
      <AdminPageHeader
        title={`Edit ${trailer.name}`}
        breadcrumb={[
          { name: "Trailers", href: "/admin/trailers" },
          { name: trailer.unit_number, href: `/admin/trailers/${id}` },
        ]}
      />
      <TrailerForm
        action={updateTrailer.bind(null, id)}
        defaults={trailer}
        locations={locations ?? []}
        categories={categories ?? []}
        submitLabel="Save changes"
        cancelHref={`/admin/trailers/${id}`}
      />
    </>
  )
}
