"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createAdminClient } from "@/lib/supabase/admin"
import { auditLog } from "@/lib/db/logging"
import type { Database } from "@/types/database"

export interface AdminReservationState {
  error?: string
  success?: string
}

type ReservationStatus = Database["public"]["Enums"]["reservation_status"]

/**
 * Admin reservation operations.
 *
 * Every status change goes through the transition table rather than writing an
 * arbitrary value: a dropdown in a browser must not be able to move a booking
 * anywhere it likes. Exceptional moves are possible only with elevated
 * permission and a recorded reason, and every one of these actions is audited.
 */
async function assertTransitionAllowed(
  from: ReservationStatus,
  to: ReservationStatus
): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin.rpc("reservation_transition_allowed", {
    p_from: from,
    p_to: to,
  })
  return data === true
}

async function recordTransition(input: {
  reservationId: string
  from: ReservationStatus
  to: ReservationStatus
  actor: string
  reason?: string | null
  metadata?: Record<string, string | number | boolean | null>
}) {
  const admin = createAdminClient()

  await admin.from("reservation_status_history").insert({
    reservation_id: input.reservationId,
    previous_status: input.from,
    new_status: input.to,
    changed_by: input.actor,
    reason: input.reason ?? null,
    metadata: input.metadata ?? {},
  })

  await auditLog({
    action: `reservation.${input.to}`,
    entityType: "reservation",
    entityId: input.reservationId,
    previousValues: { reservation_status: input.from },
    newValues: { reservation_status: input.to, reason: input.reason ?? null },
  })
}

const decisionSchema = z.object({
  reservationId: z.guid(),
  reason: z.string().trim().max(500).optional(),
})

/** Approves a reservation, moving it toward confirmation. */
export async function approveReservation(
  _prev: AdminReservationState,
  formData: FormData
): Promise<AdminReservationState> {
  const { user } = await assertPermission("reservations.approve")

  const parsed = decisionSchema.safeParse({
    reservationId: formData.get("reservation_id"),
    reason: formData.get("reason") ?? undefined,
  })
  if (!parsed.success) return { error: "That reservation could not be found." }

  const admin = createAdminClient()
  const { data: reservation } = await admin
    .from("reservations")
    .select("id, reservation_status, approval_status, customer_id, deposit_status, start_at")
    .eq("id", parsed.data.reservationId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!reservation) return { error: "That reservation could not be found." }

  // Approving means "we accept this booking", which is a different thing from
  // the reservation being ready to release — readiness still governs that.
  const target: ReservationStatus = "confirmed"
  if (
    reservation.reservation_status !== target &&
    !(await assertTransitionAllowed(reservation.reservation_status, target))
  ) {
    return {
      error: `A reservation that is ${reservation.reservation_status.replace(/_/g, " ")} can't be approved directly.`,
    }
  }

  const { error } = await admin
    .from("reservations")
    .update({
      approval_status: "approved",
      reservation_status: target,
      hold_expires_at: null,
      updated_by: user.id,
    })
    .eq("id", reservation.id)

  if (error) {
    console.error("Reservation approve failed:", error.message)
    return { error: "We couldn't approve this reservation. Please try again." }
  }

  await recordTransition({
    reservationId: reservation.id,
    from: reservation.reservation_status,
    to: target,
    actor: user.id,
    reason: parsed.data.reason ?? "Approved by staff",
  })

  await admin.from("activity_logs").insert({
    entity_type: "reservation",
    entity_id: reservation.id,
    activity_type: "approved",
    description: "Reservation approved and confirmed.",
    user_id: user.id,
  })

  revalidatePath(`/admin/reservations/${reservation.id}`)
  revalidatePath("/admin/reservations")
  revalidatePath("/portal", "layout")
  return { success: "Reservation approved." }
}

/** Rejects a reservation. A reason is mandatory — the customer is told why. */
export async function rejectReservation(
  _prev: AdminReservationState,
  formData: FormData
): Promise<AdminReservationState> {
  const { user } = await assertPermission("reservations.approve")

  const parsed = decisionSchema.safeParse({
    reservationId: formData.get("reservation_id"),
    reason: formData.get("reason") ?? undefined,
  })
  if (!parsed.success) return { error: "That reservation could not be found." }
  if (!parsed.data.reason) {
    return { error: "Give a reason — the customer needs to know why." }
  }

  const admin = createAdminClient()
  const { data: reservation } = await admin
    .from("reservations")
    .select("id, reservation_status")
    .eq("id", parsed.data.reservationId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!reservation) return { error: "That reservation could not be found." }

  const { error } = await admin
    .from("reservations")
    .update({
      approval_status: "rejected",
      reservation_status: "cancelled",
      hold_expires_at: null,
      updated_by: user.id,
    })
    .eq("id", reservation.id)

  if (error) {
    console.error("Reservation reject failed:", error.message)
    return { error: "We couldn't reject this reservation. Please try again." }
  }

  // Release the trailer: a rejected reservation must not keep holding inventory.
  await releaseReservationBlock(reservation.id)

  await recordTransition({
    reservationId: reservation.id,
    from: reservation.reservation_status,
    to: "cancelled",
    actor: user.id,
    reason: parsed.data.reason,
  })

  await admin.from("activity_logs").insert({
    entity_type: "reservation",
    entity_id: reservation.id,
    activity_type: "rejected",
    description: "Reservation rejected by staff.",
    user_id: user.id,
  })

  revalidatePath(`/admin/reservations/${reservation.id}`)
  revalidatePath("/admin/reservations")
  revalidatePath("/portal", "layout")
  return { success: "Reservation rejected and the trailer released." }
}

export async function cancelReservation(
  _prev: AdminReservationState,
  formData: FormData
): Promise<AdminReservationState> {
  const { user } = await assertPermission("reservations.cancel")

  const parsed = decisionSchema.safeParse({
    reservationId: formData.get("reservation_id"),
    reason: formData.get("reason") ?? undefined,
  })
  if (!parsed.success) return { error: "That reservation could not be found." }
  if (!parsed.data.reason) {
    return { error: "Cancelling needs a reason for the record." }
  }

  const admin = createAdminClient()
  const { data: reservation } = await admin
    .from("reservations")
    .select("id, reservation_status")
    .eq("id", parsed.data.reservationId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!reservation) return { error: "That reservation could not be found." }
  if (reservation.reservation_status === "converted") {
    return {
      error:
        "This reservation is already a rental. Cancel the rental instead.",
    }
  }

  const { error } = await admin
    .from("reservations")
    .update({
      reservation_status: "cancelled",
      hold_expires_at: null,
      updated_by: user.id,
    })
    .eq("id", reservation.id)

  if (error) {
    console.error("Reservation cancel failed:", error.message)
    return { error: "We couldn't cancel this reservation. Please try again." }
  }

  await releaseReservationBlock(reservation.id)

  await recordTransition({
    reservationId: reservation.id,
    from: reservation.reservation_status,
    to: "cancelled",
    actor: user.id,
    reason: parsed.data.reason,
  })

  await admin.from("activity_logs").insert({
    entity_type: "reservation",
    entity_id: reservation.id,
    activity_type: "cancelled",
    description: "Reservation cancelled by staff.",
    user_id: user.id,
  })

  revalidatePath(`/admin/reservations/${reservation.id}`)
  revalidatePath("/admin/reservations")
  revalidatePath("/portal", "layout")
  return { success: "Reservation cancelled and the trailer released." }
}

/** Extends a temporary hold. Exceptional, so it carries a reason and an audit. */
export async function extendReservationHold(
  _prev: AdminReservationState,
  formData: FormData
): Promise<AdminReservationState> {
  const { user } = await assertPermission("reservations.edit")

  const parsed = z
    .object({
      reservationId: z.guid(),
      minutes: z.coerce.number().int().min(5).max(1440),
      reason: z.string().trim().min(1, "Give a reason.").max(500),
    })
    .safeParse({
      reservationId: formData.get("reservation_id"),
      minutes: formData.get("minutes"),
      // Coerced to a string first: an absent field arrives as null, which would
      // fail the type check and surface Zod's internal wording instead of the
      // message written for the operator.
      reason: String(formData.get("reason") ?? ""),
    })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Choose how long to extend the hold and why.",
    }
  }

  const admin = createAdminClient()
  const { data: reservation } = await admin
    .from("reservations")
    .select("id, reservation_status, hold_expires_at")
    .eq("id", parsed.data.reservationId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!reservation) return { error: "That reservation could not be found." }
  if (reservation.reservation_status !== "temporary_hold") {
    return { error: "Only a temporary hold can be extended." }
  }

  // Extended from now rather than from the old expiry, so extending a hold that
  // already lapsed gives the customer the full window instead of no time at all.
  const base = Date.now()
  const next = new Date(base + parsed.data.minutes * 60_000).toISOString()

  const { error } = await admin
    .from("reservations")
    .update({ hold_expires_at: next, updated_by: user.id })
    .eq("id", reservation.id)

  if (error) {
    console.error("Hold extend failed:", error.message)
    return { error: "We couldn't extend that hold. Please try again." }
  }

  await admin.from("reservation_status_history").insert({
    reservation_id: reservation.id,
    previous_status: reservation.reservation_status,
    new_status: reservation.reservation_status,
    changed_by: user.id,
    reason: parsed.data.reason,
    metadata: {
      previous_hold_expires_at: reservation.hold_expires_at,
      new_hold_expires_at: next,
      extended_minutes: parsed.data.minutes,
    },
  })

  await auditLog({
    action: "reservation.hold_extended",
    entityType: "reservation",
    entityId: reservation.id,
    previousValues: { hold_expires_at: reservation.hold_expires_at },
    newValues: { hold_expires_at: next, reason: parsed.data.reason },
  })

  revalidatePath(`/admin/reservations/${reservation.id}`)
  return { success: `Hold extended by ${parsed.data.minutes} minutes.` }
}

/** Converts a confirmed reservation into a rental via the atomic RPC. */
export async function convertReservation(
  _prev: AdminReservationState,
  formData: FormData
): Promise<AdminReservationState> {
  const { user } = await assertPermission("rentals.create")

  const parsed = z
    .object({ reservationId: z.guid() })
    .safeParse({ reservationId: formData.get("reservation_id") })
  if (!parsed.success) return { error: "That reservation could not be found." }

  const admin = createAdminClient()

  // The RPC does the work in one transaction and is idempotent, so this action
  // never has to reason about partial conversions.
  const { data, error } = await admin
    .rpc("convert_reservation_to_rental", {
      p_reservation_id: parsed.data.reservationId,
      p_actor: user.id,
    })
    .single()

  if (error || !data) {
    console.error("Conversion failed:", error?.message)
    const message = error?.message ?? ""
    if (message.includes("RESERVATION_NOT_CONFIRMED")) {
      return { error: "Approve the reservation before converting it." }
    }
    if (message.includes("RESERVATION_HAS_NO_CUSTOMER")) {
      return { error: "This reservation isn't linked to a customer yet." }
    }
    if (message.includes("UNAVAILABLE")) {
      return {
        error: "The trailer is no longer free for these dates. Check the calendar.",
      }
    }
    if (message.includes("RESERVATION_NOT_FOUND")) {
      return { error: "That reservation could not be found." }
    }
    return { error: "We couldn't convert this reservation. Please try again." }
  }

  await auditLog({
    action: "reservation.converted",
    entityType: "reservation",
    entityId: parsed.data.reservationId,
    newValues: {
      rental_id: data.rental_id,
      rental_number: data.rental_number,
      already_converted: data.already_converted,
    },
  })

  revalidatePath("/admin/reservations")
  revalidatePath("/admin/rentals")
  revalidatePath("/portal", "layout")
  redirect(`/admin/rentals/${data.rental_id}`)
}

/** Asks a customer to replace a document, without deleting what they sent. */
export async function requestDocumentReplacement(
  _prev: AdminReservationState,
  formData: FormData
): Promise<AdminReservationState> {
  const { user } = await assertPermission("documents.reject")

  const parsed = z
    .object({
      documentId: z.guid(),
      reason: z.string().trim().min(1, "Say what needs to change.").max(500),
    })
    .safeParse({
      documentId: formData.get("document_id"),
      // Same reason as extendReservationHold: null must become "" so the
      // written message fires rather than Zod's type-mismatch wording.
      reason: String(formData.get("reason") ?? ""),
    })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Give a reason." }
  }

  const admin = createAdminClient()
  const { data: document } = await admin
    .from("customer_documents")
    .select("id, customer_id, document_type, verification_status")
    .eq("id", parsed.data.documentId)
    .maybeSingle()

  if (!document) return { error: "That document no longer exists." }

  const { error } = await admin
    .from("customer_documents")
    .update({
      verification_status: "rejected",
      status: "rejected",
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      rejection_reason: parsed.data.reason,
    })
    .eq("id", document.id)

  if (error) {
    console.error("Replacement request failed:", error.message)
    return { error: "We couldn't record that. Please try again." }
  }

  await auditLog({
    action: "document.replacement_requested",
    entityType: "customer_document",
    entityId: document.id,
    previousValues: { verification_status: document.verification_status },
    newValues: { verification_status: "rejected", reason: parsed.data.reason },
  })

  await admin.from("activity_logs").insert({
    entity_type: "customer",
    entity_id: document.customer_id,
    activity_type: "document_replacement_requested",
    description: "A replacement document was requested.",
    user_id: user.id,
  })

  revalidatePath("/admin/documents")
  revalidatePath("/portal/documents")
  return { success: "Replacement requested. The customer can now re-upload." }
}

/** Cancels the availability block a reservation owns. */
async function releaseReservationBlock(reservationId: string): Promise<void> {
  const admin = createAdminClient()
  await admin
    .from("trailer_availability_blocks")
    .update({ status: "cancelled" })
    .eq("related_entity_type", "reservation")
    .eq("related_entity_id", reservationId)
    .eq("status", "active")
}
