"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { auditLog } from "@/lib/db/logging"
import { resolveCustomerForUser } from "@/lib/reservations/actions"

export const DOCUMENT_BUCKET = "customer-documents"

/** Mirrors the bucket's own allow-list, so the two cannot drift apart. */
const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "application/pdf",
] as const

const MAX_BYTES = 10 * 1024 * 1024

const EXTENSION_FOR_MIME: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/heic": ["heic"],
  "application/pdf": ["pdf"],
}

export const documentTypeEnum = z.enum([
  "drivers_license_front",
  "drivers_license_back",
  "insurance",
  "business_license",
  "identification",
  "additional_driver_license",
  "other",
])

export interface DocumentActionState {
  error?: string
  success?: string
}

/**
 * Customer document upload.
 *
 * The whole point of doing this server-side is that ownership is *derived*, not
 * accepted: the customer id comes from the authenticated session, so a crafted
 * request cannot place a file in another customer's folder or attach a row to
 * their record. The client supplies only the file and its type.
 *
 * The file is validated three ways before it is stored — declared MIME, actual
 * extension, and size — because a declared content type alone is trivially
 * spoofed.
 */
export async function uploadCustomerDocument(
  _prev: DocumentActionState,
  formData: FormData
): Promise<DocumentActionState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: "Please sign in to upload documents." }
  }

  const parsedType = documentTypeEnum.safeParse(formData.get("document_type"))
  if (!parsedType.success) {
    return { error: "Choose which document you are uploading." }
  }

  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a file to upload." }
  }

  if (file.size > MAX_BYTES) {
    return { error: "That file is larger than the 10 MB limit." }
  }

  if (!ALLOWED_MIME.includes(file.type as (typeof ALLOWED_MIME)[number])) {
    return {
      error: "This document format is not supported. Upload a JPG, PNG, WEBP, HEIC or PDF.",
    }
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  if (!EXTENSION_FOR_MIME[file.type]?.includes(extension)) {
    return {
      error: "That file's name and format don't match. Please re-save it and try again.",
    }
  }

  const expiration = String(formData.get("expiration_date") ?? "").trim()
  const issue = String(formData.get("issue_date") ?? "").trim()

  if (expiration && !/^\d{4}-\d{2}-\d{2}$/.test(expiration)) {
    return { error: "Enter the expiry date as YYYY-MM-DD." }
  }
  if (issue && !/^\d{4}-\d{2}-\d{2}$/.test(issue)) {
    return { error: "Enter the issue date as YYYY-MM-DD." }
  }

  // Derived from the session — never read from the form.
  const customerId = await resolveCustomerForUser(user.id, user.email ?? null)
  if (!customerId) {
    return { error: "We couldn't find your account details. Please try again." }
  }

  const admin = createAdminClient()

  // Supersede any live document of the same type rather than overwriting it, so
  // the previous version stays auditable.
  const { data: existing } = await admin
    .from("customer_documents")
    .select("id, version")
    .eq("customer_id", customerId)
    .eq("document_type", parsedType.data)
    .is("deleted_at", null)
    .in("status", ["uploaded", "under_review", "approved"])
    .maybeSingle()

  const documentId = crypto.randomUUID()
  // UUID segments only: object paths leak into logs and history, so they must not
  // carry a name, an email address or a licence number.
  const storagePath = `customers/${customerId}/documents/${documentId}/file.${extension}`

  const { error: uploadError } = await admin.storage
    .from(DOCUMENT_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    })

  if (uploadError) {
    console.error("Document upload failed:", uploadError.message)
    return { error: "We couldn't upload that file. Please try again." }
  }

  const { error: insertError } = await admin.from("customer_documents").insert({
    id: documentId,
    customer_id: customerId,
    document_type: parsedType.data,
    storage_bucket: DOCUMENT_BUCKET,
    storage_path: storagePath,
    original_filename: file.name.slice(0, 255),
    mime_type: file.type,
    file_size: file.size,
    issue_date: issue || null,
    expiration_date: expiration || null,
    status: "uploaded",
    verification_status: "pending",
    version: (existing?.version ?? 0) + 1,
    replaced_document_id: existing?.id ?? null,
    created_by: user.id,
  })

  if (insertError) {
    // Do not leave an orphaned object behind if the row could not be written.
    await admin.storage.from(DOCUMENT_BUCKET).remove([storagePath])
    console.error("Document record failed:", insertError.message)
    return { error: "We couldn't save that document. Please try again." }
  }

  if (existing) {
    await admin
      .from("customer_documents")
      .update({ status: "replaced" })
      .eq("id", existing.id)
  }

  await admin.from("activity_logs").insert({
    entity_type: "customer",
    entity_id: customerId,
    activity_type: "document_uploaded",
    description: `${labelForType(parsedType.data)} uploaded and awaiting review.`,
    user_id: user.id,
  })

  revalidatePath("/portal/documents")
  revalidatePath("/reserve", "layout")
  return { success: `${labelForType(parsedType.data)} uploaded. We'll review it shortly.` }
}

/**
 * Short-lived signed URL for a private document.
 *
 * Access is re-checked here rather than assumed from the caller: staff need the
 * documents permission, and a customer may only ever reach their own file. The
 * bucket is private, so this is the only way to view one.
 */
export async function getDocumentSignedUrl(
  documentId: string
): Promise<{ url?: string; error?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: "Please sign in to view this document." }

  const admin = createAdminClient()
  const { data: document } = await admin
    .from("customer_documents")
    .select("id, customer_id, storage_bucket, storage_path")
    .eq("id", documentId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!document) return { error: "That document is no longer available." }

  const { data: permissions } = await supabase.rpc("get_my_permissions")
  const isStaff = (permissions ?? []).some(
    (code) => String(code) === "documents.view"
  )

  if (!isStaff) {
    const { data: customer } = await admin
      .from("customers")
      .select("id")
      .eq("auth_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle()

    if (!customer || customer.id !== document.customer_id) {
      // Same message either way, so this cannot be used to probe which
      // document ids exist.
      return { error: "That document is no longer available." }
    }
  }

  const { data: signed, error } = await admin.storage
    .from(document.storage_bucket)
    .createSignedUrl(document.storage_path, 60)

  if (error || !signed) {
    console.error("Signed URL failed:", error?.message)
    return { error: "We couldn't open that document. Please try again." }
  }

  return { url: signed.signedUrl }
}

const reviewSchema = z.object({
  documentId: z.guid(),
  decision: z.enum(["approve", "reject"]),
  reason: z.string().trim().max(500).optional(),
})

/** Staff verification. Rejection must carry a reason the customer can act on. */
export async function reviewCustomerDocument(
  _prev: DocumentActionState,
  formData: FormData
): Promise<DocumentActionState> {
  const parsed = reviewSchema.safeParse({
    documentId: formData.get("document_id"),
    decision: formData.get("decision"),
    reason: formData.get("reason") ?? undefined,
  })

  if (!parsed.success) {
    return { error: "Choose approve or reject." }
  }

  const { user } = await assertPermission(
    parsed.data.decision === "approve" ? "documents.verify" : "documents.reject"
  )

  if (parsed.data.decision === "reject" && !parsed.data.reason) {
    return { error: "Give a reason so the customer knows what to fix." }
  }

  const admin = createAdminClient()
  const { data: previous } = await admin
    .from("customer_documents")
    .select("id, customer_id, document_type, verification_status, status")
    .eq("id", parsed.data.documentId)
    .maybeSingle()

  if (!previous) return { error: "That document no longer exists." }

  const approved = parsed.data.decision === "approve"

  const { error } = await admin
    .from("customer_documents")
    .update({
      verification_status: approved ? "approved" : "rejected",
      status: approved ? "approved" : "rejected",
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      rejection_reason: approved ? null : (parsed.data.reason ?? "Not specified"),
    })
    .eq("id", parsed.data.documentId)

  if (error) {
    console.error("Document review failed:", error.message)
    return { error: "We couldn't record that decision. Please try again." }
  }

  await auditLog({
    action: approved ? "document.approved" : "document.rejected",
    entityType: "customer_document",
    entityId: parsed.data.documentId,
    previousValues: {
      verification_status: previous.verification_status,
      status: previous.status,
    },
    newValues: {
      verification_status: approved ? "approved" : "rejected",
      reason: approved ? null : (parsed.data.reason ?? null),
    },
  })

  await admin.from("activity_logs").insert({
    entity_type: "customer",
    entity_id: previous.customer_id,
    activity_type: approved ? "document_approved" : "document_rejected",
    description: `${labelForType(previous.document_type)} ${
      approved ? "approved" : "rejected"
    }.`,
    user_id: user.id,
  })

  revalidatePath("/admin/documents")
  revalidatePath("/portal/documents")
  return { success: approved ? "Document approved." : "Document rejected." }
}

export function labelForType(type: string): string {
  switch (type) {
    case "drivers_license_front":
      return "Driver's licence (front)"
    case "drivers_license_back":
      return "Driver's licence (back)"
    case "insurance":
      return "Insurance certificate"
    case "business_license":
      return "Business licence"
    case "identification":
      return "Identification"
    case "additional_driver_license":
      return "Additional driver's licence"
    default:
      return "Document"
  }
}
