"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { activityLog, auditLog } from "@/lib/db/logging"
import { formatEnumLabel } from "@/lib/utils/format"
import {
  availabilityBlockSchema,
  trailerSchema,
  photoTypeEnum,
  trailerStatusEnum,
  type TrailerInput,
} from "@/lib/validation/trailer"

export interface TrailerFormState {
  error?: string
  success?: string
}

/** Money field that may be left blank, meaning "not published". */
const optionalMoney = z.preprocess(
  (value) =>
    value === "" || value === null || value === undefined
      ? undefined
      : Number(value),
  z.number().nonnegative("Amounts cannot be negative.").optional()
)

function parseForm(formData: FormData) {
  const checkbox = (name: string) => formData.get(name) === "on"

  return trailerSchema.safeParse({
    location_id: formData.get("location_id"),
    trailer_category_id: formData.get("trailer_category_id") ?? "",
    unit_number: formData.get("unit_number"),
    slug: formData.get("slug"),
    name: formData.get("name"),
    short_description: formData.get("short_description") ?? "",
    description: formData.get("description") ?? "",
    vin: formData.get("vin") ?? "",
    serial_number: formData.get("serial_number") ?? "",
    manufacturer: formData.get("manufacturer") ?? "",
    model: formData.get("model") ?? "",
    model_year: formData.get("model_year") ?? "",
    length: formData.get("length") ?? "",
    width: formData.get("width") ?? "",
    height: formData.get("height") ?? "",
    empty_weight: formData.get("empty_weight") ?? "",
    gvwr: formData.get("gvwr") ?? "",
    axle_count: formData.get("axle_count") ?? "",
    electrical_service: formData.get("electrical_service") ?? "",
    electrical_requirements: formData.get("electrical_requirements") ?? "",
    generator_required: checkbox("generator_required"),
    water_capacity: formData.get("water_capacity") ?? "",
    wastewater_capacity: formData.get("wastewater_capacity") ?? "",
    propane_configuration: formData.get("propane_configuration") ?? "",
    hitch_type: formData.get("hitch_type") ?? "",
    status: formData.get("status") ?? "available",
    rental_enabled: checkbox("rental_enabled"),
    sale_enabled: checkbox("sale_enabled"),
    featured: checkbox("featured"),
    website_visible: checkbox("website_visible"),
    daily_rate: formData.get("daily_rate") ?? "",
    weekly_rate: formData.get("weekly_rate") ?? "",
    monthly_rate: formData.get("monthly_rate") ?? "",
    security_deposit: formData.get("security_deposit") ?? "",
    cleaning_fee: formData.get("cleaning_fee") ?? "",
    mileage_rate: formData.get("mileage_rate") ?? "",
    minimum_rental_days: formData.get("minimum_rental_days") ?? "1",
    sale_price: formData.get("sale_price") ?? "",
  })
}

function toRow(data: TrailerInput) {
  return {
    location_id: data.location_id,
    trailer_category_id: data.trailer_category_id || null,
    unit_number: data.unit_number,
    slug: data.slug,
    name: data.name,
    short_description: data.short_description || null,
    description: data.description || null,
    vin: data.vin || null,
    serial_number: data.serial_number || null,
    manufacturer: data.manufacturer || null,
    model: data.model || null,
    model_year: data.model_year ?? null,
    length: data.length ?? null,
    width: data.width ?? null,
    height: data.height ?? null,
    empty_weight: data.empty_weight ?? null,
    gvwr: data.gvwr ?? null,
    axle_count: data.axle_count ?? null,
    electrical_service: data.electrical_service || null,
    electrical_requirements: data.electrical_requirements || null,
    generator_required: data.generator_required,
    water_capacity: data.water_capacity ?? null,
    wastewater_capacity: data.wastewater_capacity ?? null,
    propane_configuration: data.propane_configuration || null,
    hitch_type: data.hitch_type || null,
    status: data.status,
    rental_enabled: data.rental_enabled,
    sale_enabled: data.sale_enabled,
    featured: data.featured,
    website_visible: data.website_visible,
    daily_rate: data.daily_rate ?? null,
    weekly_rate: data.weekly_rate ?? null,
    monthly_rate: data.monthly_rate ?? null,
    security_deposit: data.security_deposit ?? null,
    cleaning_fee: data.cleaning_fee ?? null,
    mileage_rate: data.mileage_rate ?? null,
    minimum_rental_days: data.minimum_rental_days,
    sale_price: data.sale_price ?? null,
  }
}

export async function createTrailer(
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  const { user } = await assertPermission("trailers.create")
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const row = { ...toRow(parsed.data), created_by: user.id, updated_by: user.id }

  const { data: trailer, error } = await supabase
    .from("trailers")
    .insert(row)
    .select("id")
    .single()

  if (error || !trailer) {
    console.error("Trailer create failed:", error?.message)
    return {
      error: error?.code === "23505"
        ? "That unit number, slug or VIN is already in use."
        : "We couldn't create this trailer. Please try again.",
    }
  }

  await auditLog({
    action: "trailer.created",
    entityType: "trailer",
    entityId: trailer.id,
    newValues: row,
  })
  await activityLog({
    entityType: "trailer",
    entityId: trailer.id,
    activityType: "created",
    description: `Trailer ${parsed.data.name} created.`,
  })

  revalidatePath("/admin/trailers")
  redirect(`/admin/trailers/${trailer.id}`)
}

export async function updateTrailer(
  trailerId: string,
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  const { user } = await assertPermission("trailers.edit")
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("trailers")
    .select("*")
    .eq("id", trailerId)
    .maybeSingle()

  const row = { ...toRow(parsed.data), updated_by: user.id }
  const { error } = await supabase
    .from("trailers")
    .update(row)
    .eq("id", trailerId)

  if (error) {
    console.error("Trailer update failed:", error.message)
    return {
      error: error.code === "23505"
        ? "That unit number, slug or VIN is already in use."
        : "We couldn't save your changes. Please try again.",
    }
  }

  await auditLog({
    action: "trailer.updated",
    entityType: "trailer",
    entityId: trailerId,
    previousValues: previous ?? null,
    newValues: row,
  })

  if (previous && previous.status !== row.status) {
    await auditLog({
      action: "trailer.status_changed",
      entityType: "trailer",
      entityId: trailerId,
      previousValues: { status: previous.status },
      newValues: { status: row.status },
    })
    await activityLog({
      entityType: "trailer",
      entityId: trailerId,
      activityType: "status_change",
      description: `Trailer status changed from ${formatEnumLabel(previous.status)} to ${formatEnumLabel(row.status)}.`,
    })
  } else {
    await activityLog({
      entityType: "trailer",
      entityId: trailerId,
      activityType: "updated",
      description: "Trailer details updated.",
    })
  }

  revalidatePath("/admin/trailers")
  revalidatePath(`/admin/trailers/${trailerId}`)
  redirect(`/admin/trailers/${trailerId}`)
}

// ---------------------------------------------------------------------------
// Features
// ---------------------------------------------------------------------------
export async function setTrailerFeatures(
  trailerId: string,
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  await assertPermission("trailers.edit")

  const featureIds = formData.getAll("feature_ids").map(String).filter(Boolean)
  const supabase = await createClient()

  const { error: deleteError } = await supabase
    .from("trailer_feature_assignments")
    .delete()
    .eq("trailer_id", trailerId)

  if (deleteError) {
    console.error("Feature clear failed:", deleteError.message)
    return { error: "We couldn't update features. Please try again." }
  }

  if (featureIds.length > 0) {
    const { error } = await supabase.from("trailer_feature_assignments").insert(
      featureIds.map((featureId) => ({
        trailer_id: trailerId,
        feature_id: featureId,
      }))
    )
    if (error) {
      console.error("Feature assign failed:", error.message)
      return { error: "We couldn't update features. Please try again." }
    }
  }

  await activityLog({
    entityType: "trailer",
    entityId: trailerId,
    activityType: "updated",
    description: `Features updated (${featureIds.length} assigned).`,
  })

  revalidatePath(`/admin/trailers/${trailerId}`)
  return { success: "Features saved." }
}

// ---------------------------------------------------------------------------
// Equipment
// ---------------------------------------------------------------------------
export async function addEquipment(
  trailerId: string,
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  await assertPermission("trailers.edit")

  const name = String(formData.get("name") ?? "").trim()
  if (!name) return { error: "Equipment name is required." }

  const quantityRaw = Number(formData.get("quantity") ?? 1)
  const quantity = Number.isFinite(quantityRaw) && quantityRaw >= 1 ? Math.floor(quantityRaw) : 1

  const supabase = await createClient()
  const { error } = await supabase.from("trailer_equipment").insert({
    trailer_id: trailerId,
    name,
    manufacturer: String(formData.get("manufacturer") ?? "") || null,
    model: String(formData.get("model") ?? "") || null,
    serial_number: String(formData.get("serial_number") ?? "") || null,
    quantity,
    notes: String(formData.get("notes") ?? "") || null,
  })

  if (error) {
    console.error("Equipment add failed:", error.message)
    return { error: "We couldn't add that equipment. Please try again." }
  }

  revalidatePath(`/admin/trailers/${trailerId}`)
  return { success: "Equipment added." }
}

export async function removeEquipment(trailerId: string, equipmentId: string) {
  await assertPermission("trailers.edit")

  const supabase = await createClient()
  await supabase.from("trailer_equipment").delete().eq("id", equipmentId)
  revalidatePath(`/admin/trailers/${trailerId}`)
}

// ---------------------------------------------------------------------------
// Availability blocks
// ---------------------------------------------------------------------------
export async function addAvailabilityBlock(
  trailerId: string,
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  const { user } = await assertPermission("trailers.edit")

  const parsed = availabilityBlockSchema.safeParse({
    trailer_id: trailerId,
    start_at: formData.get("start_at"),
    end_at: formData.get("end_at"),
    block_type: formData.get("block_type"),
    reason: formData.get("reason") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the dates." }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("trailer_availability_blocks").insert({
    trailer_id: trailerId,
    start_at: parsed.data.start_at.toISOString(),
    end_at: parsed.data.end_at.toISOString(),
    block_type: parsed.data.block_type,
    reason: parsed.data.reason || null,
    created_by: user.id,
  })

  if (error) {
    console.error("Availability block failed:", error.message)
    return { error: "We couldn't add that block. Please try again." }
  }

  await activityLog({
    entityType: "trailer",
    entityId: trailerId,
    activityType: "availability",
    description: `${formatEnumLabel(parsed.data.block_type)} block added.`,
  })

  revalidatePath(`/admin/trailers/${trailerId}`)
  return { success: "Availability block added." }
}

export async function cancelAvailabilityBlock(
  trailerId: string,
  blockId: string
) {
  await assertPermission("trailers.edit")

  const supabase = await createClient()
  await supabase
    .from("trailer_availability_blocks")
    .update({ status: "cancelled" })
    .eq("id", blockId)

  await activityLog({
    entityType: "trailer",
    entityId: trailerId,
    activityType: "availability",
    description: "Availability block cancelled.",
  })

  revalidatePath(`/admin/trailers/${trailerId}`)
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------
export async function addPhotoRecord(
  trailerId: string,
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  await assertPermission("trailers.edit")

  const storagePath = String(formData.get("storage_path") ?? "").trim()
  if (!storagePath) {
    return { error: "Upload a photo first." }
  }

  // The path is a form value, so it cannot be trusted to point at the object
  // that was just uploaded. Uploads always land under the trailer's own
  // prefix; anything else would attach another trailer's file to this record.
  if (!storagePath.startsWith(`${trailerId}/`) || storagePath.includes("..")) {
    return { error: "That upload didn't complete correctly. Please try again." }
  }

  // Validate the enum rather than casting a raw form value onto the column.
  const parsedPhotoType = photoTypeEnum.safeParse(
    formData.get("photo_type") ?? "exterior"
  )
  if (!parsedPhotoType.success) {
    return { error: "Choose a valid photo type." }
  }

  const supabase = await createClient()

  const { count } = await supabase
    .from("trailer_photos")
    .select("id", { count: "exact", head: true })
    .eq("trailer_id", trailerId)

  const { error } = await supabase.from("trailer_photos").insert({
    trailer_id: trailerId,
    storage_path: storagePath,
    alt_text: String(formData.get("alt_text") ?? "") || null,
    caption: String(formData.get("caption") ?? "") || null,
    photo_type: parsedPhotoType.data,
    sort_order: count ?? 0,
    is_primary: (count ?? 0) === 0,
  })

  if (error) {
    console.error("Photo record failed:", error.message)
    return { error: "We couldn't save that photo. Please try again." }
  }

  await auditLog({
    action: "trailer.photo_added",
    entityType: "trailer",
    entityId: trailerId,
    newValues: { storage_path: storagePath, photo_type: parsedPhotoType.data },
  })

  revalidatePath(`/admin/trailers/${trailerId}`)
  return { success: "Photo added." }
}

export async function setPrimaryPhoto(trailerId: string, photoId: string) {
  await assertPermission("trailers.edit")

  const supabase = await createClient()
  await supabase
    .from("trailer_photos")
    .update({ is_primary: false })
    .eq("trailer_id", trailerId)
  // Scoped to the trailer as well as the photo: an id from another trailer
  // would otherwise leave that trailer with two primary photos.
  await supabase
    .from("trailer_photos")
    .update({ is_primary: true })
    .eq("id", photoId)
    .eq("trailer_id", trailerId)

  revalidatePath(`/admin/trailers/${trailerId}`)
}

export async function movePhoto(
  trailerId: string,
  photoId: string,
  direction: "up" | "down"
) {
  await assertPermission("trailers.edit")

  const supabase = await createClient()
  const { data: photos } = await supabase
    .from("trailer_photos")
    .select("id, sort_order")
    .eq("trailer_id", trailerId)
    .order("sort_order")

  if (!photos) return

  const index = photos.findIndex((p) => p.id === photoId)
  const swapIndex = direction === "up" ? index - 1 : index + 1
  if (index < 0 || swapIndex < 0 || swapIndex >= photos.length) return

  await supabase
    .from("trailer_photos")
    .update({ sort_order: photos[swapIndex].sort_order })
    .eq("id", photos[index].id)
  await supabase
    .from("trailer_photos")
    .update({ sort_order: photos[index].sort_order })
    .eq("id", photos[swapIndex].id)

  revalidatePath(`/admin/trailers/${trailerId}`)
}

export async function deletePhoto(trailerId: string, photoId: string) {
  await assertPermission("trailers.edit")

  const supabase = await createClient()
  // Scoped to the trailer so a mismatched id cannot delete another trailer's
  // photo and then promote a new primary on the wrong record.
  const { data: photo } = await supabase
    .from("trailer_photos")
    .select("storage_path, is_primary")
    .eq("id", photoId)
    .eq("trailer_id", trailerId)
    .maybeSingle()

  if (!photo) return

  await supabase
    .from("trailer_photos")
    .delete()
    .eq("id", photoId)
    .eq("trailer_id", trailerId)

  if (photo.storage_path && !photo.storage_path.startsWith("seed/")) {
    // The row is gone either way; a failure here leaves an unreferenced object
    // rather than a broken page, so it is logged instead of thrown.
    const { error: removeError } = await supabase.storage
      .from("trailer-images")
      .remove([photo.storage_path])
    if (removeError) {
      console.error(
        "Storage object left behind after photo delete:",
        photo.storage_path,
        removeError.message
      )
    }
  }

  await auditLog({
    action: "trailer.photo_deleted",
    entityType: "trailer",
    entityId: trailerId,
    previousValues: {
      photo_id: photoId,
      storage_path: photo.storage_path,
      was_primary: photo.is_primary,
    },
  })

  // Promote another photo to primary if we just removed the primary one.
  if (photo?.is_primary) {
    const { data: next } = await supabase
      .from("trailer_photos")
      .select("id")
      .eq("trailer_id", trailerId)
      .order("sort_order")
      .limit(1)
      .maybeSingle()
    if (next) {
      await supabase
        .from("trailer_photos")
        .update({ is_primary: true })
        .eq("id", next.id)
    }
  }

  revalidatePath(`/admin/trailers/${trailerId}`)
}

// ---------------------------------------------------------------------------
// Pricing (edited inline on the trailer's Pricing tab)
// ---------------------------------------------------------------------------
const pricingSchema = z.object({
  daily_rate: optionalMoney,
  weekly_rate: optionalMoney,
  monthly_rate: optionalMoney,
  security_deposit: optionalMoney,
  cleaning_fee: optionalMoney,
  mileage_rate: optionalMoney,
  sale_price: optionalMoney,
  replacement_value: optionalMoney,
  minimum_rental_days: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? 1 : Number(v)),
    z.number().int().min(1, "Minimum rental must be at least one day.")
  ),
})

export async function updateTrailerPricing(
  trailerId: string,
  _prev: TrailerFormState,
  formData: FormData
): Promise<TrailerFormState> {
  const { user } = await assertPermission("trailers.edit")

  const parsed = pricingSchema.safeParse({
    daily_rate: formData.get("daily_rate") ?? "",
    weekly_rate: formData.get("weekly_rate") ?? "",
    monthly_rate: formData.get("monthly_rate") ?? "",
    security_deposit: formData.get("security_deposit") ?? "",
    cleaning_fee: formData.get("cleaning_fee") ?? "",
    mileage_rate: formData.get("mileage_rate") ?? "",
    sale_price: formData.get("sale_price") ?? "",
    replacement_value: formData.get("replacement_value") ?? "",
    minimum_rental_days: formData.get("minimum_rental_days") ?? 1,
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the rates." }
  }

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("trailers")
    .select(
      "daily_rate, weekly_rate, monthly_rate, security_deposit, cleaning_fee, mileage_rate, sale_price, replacement_value, minimum_rental_days"
    )
    .eq("id", trailerId)
    .maybeSingle()

  const row = {
    daily_rate: parsed.data.daily_rate ?? null,
    weekly_rate: parsed.data.weekly_rate ?? null,
    monthly_rate: parsed.data.monthly_rate ?? null,
    security_deposit: parsed.data.security_deposit ?? null,
    cleaning_fee: parsed.data.cleaning_fee ?? null,
    mileage_rate: parsed.data.mileage_rate ?? null,
    sale_price: parsed.data.sale_price ?? null,
    replacement_value: parsed.data.replacement_value ?? null,
    minimum_rental_days: parsed.data.minimum_rental_days,
    updated_by: user.id,
  }

  const { error } = await supabase
    .from("trailers")
    .update(row)
    .eq("id", trailerId)

  if (error) {
    console.error("Trailer pricing update failed:", error.message)
    return { error: "We couldn't save these rates. Please try again." }
  }

  await auditLog({
    action: "trailer.pricing_changed",
    entityType: "trailer",
    entityId: trailerId,
    previousValues: previous ?? null,
    newValues: row,
  })
  await activityLog({
    entityType: "trailer",
    entityId: trailerId,
    activityType: "pricing_changed",
    description: "Trailer rates updated.",
  })

  revalidatePath(`/admin/trailers/${trailerId}`)
  revalidatePath("/admin/pricing")
  return { success: "Rates saved." }
}

/** Status change on its own, so it can sit behind a confirmation dialog. */
export async function changeTrailerStatus(
  trailerId: string,
  status: string
) {
  const { user } = await assertPermission("trailers.edit")

  const parsed = trailerStatusEnum.safeParse(status)
  if (!parsed.success) return

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("trailers")
    .select("status")
    .eq("id", trailerId)
    .maybeSingle()

  if (!previous || previous.status === parsed.data) return

  const { error } = await supabase
    .from("trailers")
    .update({ status: parsed.data, updated_by: user.id })
    .eq("id", trailerId)

  if (error) {
    console.error("Trailer status change failed:", error.message)
    return
  }

  await auditLog({
    action: "trailer.status_changed",
    entityType: "trailer",
    entityId: trailerId,
    previousValues: { status: previous.status },
    newValues: { status: parsed.data },
  })
  await activityLog({
    entityType: "trailer",
    entityId: trailerId,
    activityType: "status_change",
    description: `Trailer status changed from ${formatEnumLabel(previous.status)} to ${formatEnumLabel(parsed.data)}.`,
  })

  revalidatePath("/admin/trailers")
  revalidatePath(`/admin/trailers/${trailerId}`)
}
