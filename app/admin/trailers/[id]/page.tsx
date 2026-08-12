import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ExternalLink, Pencil } from "lucide-react"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { AvailabilityManager } from "@/components/trailers/availability-manager"
import { EquipmentManager } from "@/components/trailers/equipment-manager"
import { FeatureManager } from "@/components/trailers/feature-manager"
import { PhotoManager } from "@/components/trailers/photo-manager"
import { TrailerSpecifications } from "@/components/trailers/trailer-specifications"

import {
  addAvailabilityBlock,
  addEquipment,
  addPhotoRecord,
  cancelAvailabilityBlock,
  deletePhoto,
  movePhoto,
  removeEquipment,
  setPrimaryPhoto,
  setTrailerFeatures,
} from "../actions"

export const metadata: Metadata = { title: "Trailer" }

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value ?? "—"}</dd>
    </div>
  )
}

export default async function TrailerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requirePermission("trailers.view")
  const { permissions } = await getCurrentUser()
  const { id } = await params
  const canEdit = permissions.has("trailers.edit")

  const supabase = await createClient()
  const { data: trailer } = await supabase
    .from("trailers")
    .select(
      "*, trailer_categories(name), locations!trailers_location_id_fkey(name), trailer_photos(*), trailer_equipment(*), trailer_feature_assignments(feature_id)"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle()

  if (!trailer) notFound()

  const [{ data: features }, { data: blocks }, { data: activity }] =
    await Promise.all([
      supabase
        .from("trailer_features")
        .select("id, name, category")
        .order("category")
        .order("name"),
      supabase
        .from("trailer_availability_blocks")
        .select("*")
        .eq("trailer_id", id)
        .order("start_at", { ascending: false }),
      supabase
        .from("activity_logs")
        .select("id, activity_type, description, created_at")
        .eq("entity_type", "trailer")
        .eq("entity_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
    ])

  const assignedIds = (trailer.trailer_feature_assignments ?? []).map(
    (a) => a.feature_id
  )
  const equipment = (trailer.trailer_equipment ?? []).filter((e) => e.is_active)

  return (
    <>
      <AdminPageHeader
        title={trailer.name}
        description={`Unit ${trailer.unit_number} · ${trailer.locations?.name ?? "No location"}`}
        breadcrumb={[{ name: "Trailers", href: "/admin/trailers" }]}
        actions={
          <>
            {trailer.website_visible && trailer.rental_enabled && (
              <Button variant="outline" asChild>
                <Link href={`/rentals/${trailer.slug}`} target="_blank">
                  <ExternalLink className="mr-1 size-4" aria-hidden />
                  View public page
                </Link>
              </Button>
            )}
            {canEdit && (
              <Button asChild>
                <Link href={`/admin/trailers/${id}/edit`}>
                  <Pencil className="mr-1 size-4" aria-hidden />
                  Edit
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <StatusBadge status={trailer.status} />
        {trailer.rental_enabled && <Badge variant="secondary">Rental</Badge>}
        {trailer.sale_enabled && <Badge variant="secondary">For sale</Badge>}
        {trailer.featured && <Badge>Featured</Badge>}
        {!trailer.website_visible && <Badge variant="outline">Hidden from website</Badge>}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="mb-4 flex w-full flex-wrap justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="photos">Photos</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="equipment">Equipment</TabsTrigger>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
          <TabsTrigger value="availability">Availability</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  <DetailRow label="Unit number" value={trailer.unit_number} />
                  <DetailRow label="Slug" value={trailer.slug} />
                  <DetailRow
                    label="Category"
                    value={trailer.trailer_categories?.name}
                  />
                  <DetailRow label="Location" value={trailer.locations?.name} />
                  <DetailRow label="Status" value={<StatusBadge status={trailer.status} />} />
                  <DetailRow
                    label="Next service"
                    value={trailer.next_service_date ? formatDate(trailer.next_service_date) : null}
                  />
                  <DetailRow
                    label="Next inspection"
                    value={
                      trailer.next_inspection_date
                        ? formatDate(trailer.next_inspection_date)
                        : null
                    }
                  />
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Description</CardTitle>
              </CardHeader>
              <CardContent>
                {trailer.short_description && (
                  <p className="mb-3 text-sm font-medium">
                    {trailer.short_description}
                  </p>
                )}
                {trailer.description ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {trailer.description}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No description yet.
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Specifications</CardTitle>
              </CardHeader>
              <CardContent>
                <TrailerSpecifications trailer={trailer} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="photos">
          <PhotoManager
            trailerId={id}
            photos={trailer.trailer_photos ?? []}
            addAction={addPhotoRecord.bind(null, id)}
            setPrimaryAction={setPrimaryPhoto.bind(null, id)}
            moveAction={movePhoto.bind(null, id)}
            deleteAction={deletePhoto.bind(null, id)}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="features">
          <FeatureManager
            features={features ?? []}
            assignedIds={assignedIds}
            action={setTrailerFeatures.bind(null, id)}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="equipment">
          <EquipmentManager
            equipment={equipment}
            addAction={addEquipment.bind(null, id)}
            removeAction={removeEquipment.bind(null, id)}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="pricing">
          <Card className="max-w-xl">
            <CardHeader>
              <CardTitle className="text-base">Base rates</CardTitle>
            </CardHeader>
            <CardContent>
              <dl>
                <DetailRow label="Daily rate" value={formatCurrency(trailer.daily_rate)} />
                <DetailRow label="Weekly rate" value={formatCurrency(trailer.weekly_rate)} />
                <DetailRow label="Monthly rate" value={formatCurrency(trailer.monthly_rate)} />
                <DetailRow
                  label="Security deposit"
                  value={formatCurrency(trailer.security_deposit)}
                />
                <DetailRow label="Cleaning fee" value={formatCurrency(trailer.cleaning_fee)} />
                <DetailRow
                  label="Mileage rate"
                  value={
                    trailer.mileage_rate
                      ? `${formatCurrency(trailer.mileage_rate)}/mile`
                      : null
                  }
                />
                <DetailRow
                  label="Minimum rental"
                  value={`${trailer.minimum_rental_days} day${trailer.minimum_rental_days === 1 ? "" : "s"}`}
                />
                <DetailRow label="Sale price" value={formatCurrency(trailer.sale_price)} />
              </dl>
              <p className="mt-4 text-xs text-muted-foreground">
                Seasonal, weekend and long-term rules apply on top of these base
                rates. Manage them in{" "}
                <Link href="/admin/pricing" className="underline">
                  Pricing
                </Link>
                .
              </p>
              {canEdit && (
                <Button variant="outline" className="mt-4" asChild>
                  <Link href={`/admin/trailers/${id}/edit`}>Edit rates</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="availability">
          <AvailabilityManager
            blocks={blocks ?? []}
            addAction={addAvailabilityBlock.bind(null, id)}
            cancelAction={cancelAvailabilityBlock.bind(null, id)}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="activity">
          {activity && activity.length > 0 ? (
            <Card>
              <CardContent className="pt-6">
                <ol className="space-y-4">
                  {activity.map((entry) => (
                    <li key={entry.id} className="flex gap-3">
                      <div
                        className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-500"
                        aria-hidden
                      />
                      <div>
                        <p className="text-sm">{entry.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatEnumLabel(entry.activity_type)} ·{" "}
                          {formatDateTime(entry.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              title="No activity recorded yet."
              description="Status changes and edits to this trailer are logged here."
            />
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}
