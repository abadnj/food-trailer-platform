"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createAdminClient } from "@/lib/supabase/admin"
import { auditLog } from "@/lib/db/logging"
import type { Database } from "@/types/database"

export interface AdminRentalState {
  error?: string
  success?: string
}

type RentalStatus = Database["public"]["Enums"]["rental_status"]

/**
 * Admin rental operations.
 *
 * Operational status changes are validated against rental_transitions, so staff
 * cannot move a rental to an arbitrary state from a dropdown — an illegal move is
 * refused with an explanation rather than silently written. Extension and
 * availability go through the existing atomic RPC.
 */
export async function updateRentalStatus(
  _prev: AdminRentalState,
  formData: FormData
): Promise<AdminRentalState> {
  const { user } = await assertPermission("rentals.edit")

  const parsed = z
    .object({
      rentalId: z.guid(),
      status: z.string().min(1),
      reason: z.string().trim().max(500).optional(),
    })
    .safeParse({
      rentalId: formData.get("rental_id"),
      status: formData.get("status"),
      reason: formData.get("reason") ?? undefined,
    })

  if (!parsed.success) return { error: "Choose a status to move to." }

  const admin = createAdminClient()
  const { data: rental } = await admin
    .from("rentals")
    .select("id, rental_number, status, start_at")
    .eq("id", parsed.data.rentalId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!rental) return { error: "That rental could not be found." }

  const target = parsed.data.status as RentalStatus

  const { data: allowed } = await admin.rpc("rental_transition_allowed", {
    p_from: rental.status,
    p_to: target,
  })

  if (allowed !== true) {
    return {
      error: `A rental that is ${rental.status.replace(/_/g, " ")} can't move to ${target.replace(/_/g, " ")}.`,
    }
  }

  // Cancelling and disputing are the transitions the rules mark as needing a
  // reason; check the table rather than hard-coding that list here.
  const { data: rule } = await admin
    .from("rental_transitions")
    .select("requires_reason")
    .eq("from_status", rental.status)
    .eq("to_status", target)
    .maybeSingle()

  if (rule?.requires_reason && !parsed.data.reason) {
    return { error: "This change needs a reason for the record." }
  }

  const patch: Database["public"]["Tables"]["rentals"]["Update"] = {
    status: target,
    updated_by: user.id,
  }

  // Completing a rental records when it actually came back and frees the trailer.
  //
  // Never earlier than the start: the schema requires actual_end_at >= start_at,
  // and a rental being closed out before its start date (an early cancellation
  // handled as completion, or a test run against future dates) would otherwise
  // fail on that constraint with nothing useful to show the operator.
  if (target === "completed") {
    const now = new Date()
    const start = new Date(rental.start_at)
    patch.actual_end_at = (now > start ? now : start).toISOString()
  }

  const { error } = await admin
    .from("rentals")
    .update(patch)
    .eq("id", rental.id)

  if (error) {
    console.error("Rental status update failed:", error.message)
    // Surface a constraint rejection as something actionable rather than as a
    // generic failure the operator can only retry into.
    if (error.code === "23514") {
      return {
        error:
          "That change conflicts with this rental's dates. Check the start and return dates before trying again.",
      }
    }
    return { error: "We couldn't update this rental. Please try again." }
  }

  if (target === "completed" || target === "cancelled") {
    // The trailer is back: release the block so the dates become bookable.
    await admin
      .from("trailer_availability_blocks")
      .update({ status: target === "cancelled" ? "cancelled" : "expired" })
      .eq("related_entity_type", "rental")
      .eq("related_entity_id", rental.id)
      .eq("status", "active")
  }

  await admin.from("rental_status_history").insert({
    rental_id: rental.id,
    previous_status: rental.status,
    new_status: target,
    changed_by: user.id,
    reason: parsed.data.reason ?? null,
  })

  await auditLog({
    action: `rental.${target}`,
    entityType: "rental",
    entityId: rental.id,
    previousValues: { status: rental.status },
    newValues: { status: target, reason: parsed.data.reason ?? null },
  })

  await admin.from("activity_logs").insert({
    entity_type: "rental",
    entity_id: rental.id,
    activity_type: "status_change",
    description: `Rental ${rental.rental_number} moved to ${target.replace(/_/g, " ")}.`,
    user_id: user.id,
  })

  revalidatePath(`/admin/rentals/${rental.id}`)
  revalidatePath("/admin/rentals")
  revalidatePath("/portal", "layout")
  return { success: `Rental moved to ${target.replace(/_/g, " ")}.` }
}

export async function approveRental(
  _prev: AdminRentalState,
  formData: FormData
): Promise<AdminRentalState> {
  const { user } = await assertPermission("rentals.approve")

  const parsed = z
    .object({ rentalId: z.guid() })
    .safeParse({ rentalId: formData.get("rental_id") })
  if (!parsed.success) return { error: "That rental could not be found." }

  const admin = createAdminClient()
  const { data: rental } = await admin
    .from("rentals")
    .select("id, approval_status")
    .eq("id", parsed.data.rentalId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!rental) return { error: "That rental could not be found." }

  const { error } = await admin
    .from("rentals")
    .update({ approval_status: "approved", updated_by: user.id })
    .eq("id", rental.id)

  if (error) {
    console.error("Rental approve failed:", error.message)
    return { error: "We couldn't approve this rental. Please try again." }
  }

  await auditLog({
    action: "rental.approved",
    entityType: "rental",
    entityId: rental.id,
    previousValues: { approval_status: rental.approval_status },
    newValues: { approval_status: "approved" },
  })

  revalidatePath(`/admin/rentals/${rental.id}`)
  return { success: "Rental approved." }
}

/**
 * Records a deposit state change made outside the app.
 *
 * Phase 2 has no payment integration, so this is a manual bookkeeping entry —
 * which is exactly why it is permission-gated and audited with both the old and
 * new value.
 */
export async function recordDepositStatus(
  _prev: AdminRentalState,
  formData: FormData
): Promise<AdminRentalState> {
  const { user } = await assertPermission("deposits.edit")

  const parsed = z
    .object({
      rentalId: z.guid(),
      depositStatus: z.enum([
        "not_required",
        "required",
        "pending",
        "authorized",
        "paid",
        "partially_refunded",
        "refunded",
        "forfeited",
      ]),
      note: z.string().trim().max(500).optional(),
    })
    .safeParse({
      rentalId: formData.get("rental_id"),
      depositStatus: formData.get("deposit_status"),
      note: formData.get("note") ?? undefined,
    })

  if (!parsed.success) return { error: "Choose a deposit state." }

  const admin = createAdminClient()
  const { data: rental } = await admin
    .from("rentals")
    .select("id, rental_number, deposit_status")
    .eq("id", parsed.data.rentalId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!rental) return { error: "That rental could not be found." }

  const { error } = await admin
    .from("rentals")
    .update({ deposit_status: parsed.data.depositStatus, updated_by: user.id })
    .eq("id", rental.id)

  if (error) {
    console.error("Deposit update failed:", error.message)
    return { error: "We couldn't record that. Please try again." }
  }

  await auditLog({
    action: "rental.deposit_status_changed",
    entityType: "rental",
    entityId: rental.id,
    previousValues: { deposit_status: rental.deposit_status },
    newValues: {
      deposit_status: parsed.data.depositStatus,
      note: parsed.data.note ?? null,
    },
  })

  await admin.from("activity_logs").insert({
    entity_type: "rental",
    entity_id: rental.id,
    activity_type: "deposit_recorded",
    description: `Deposit marked ${parsed.data.depositStatus.replace(/_/g, " ")}.`,
    user_id: user.id,
  })

  revalidatePath(`/admin/rentals/${rental.id}`)
  revalidatePath("/portal", "layout")
  return { success: "Deposit state recorded." }
}

/** Extends a rental through the atomic RPC, which validates availability. */
export async function extendRental(
  _prev: AdminRentalState,
  formData: FormData
): Promise<AdminRentalState> {
  const { user } = await assertPermission("rentals.extend")

  const parsed = z
    .object({
      rentalId: z.guid(),
      newEndDate: z.iso.date("Choose a new return date."),
      amount: z.coerce.number().min(0).max(1_000_000).optional(),
      reason: z.string().trim().max(500).optional(),
    })
    .safeParse({
      rentalId: formData.get("rental_id"),
      newEndDate: formData.get("new_end_date"),
      amount: formData.get("amount") || 0,
      reason: formData.get("reason") ?? undefined,
    })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the new date." }
  }

  const admin = createAdminClient()

  // End of the chosen day, matching how rental windows are anchored elsewhere.
  const newEnd = `${parsed.data.newEndDate}T23:59:59.999Z`

  const { error } = await admin
    .rpc("extend_rental", {
      p_rental_id: parsed.data.rentalId,
      p_new_end_at: newEnd,
      p_extension_amount: parsed.data.amount ?? 0,
      p_actor: user.id,
      p_reason: parsed.data.reason ?? undefined,
    })
    .single()

  if (error) {
    console.error("Rental extension failed:", error.message)
    const message = error.message
    if (message.includes("UNAVAILABLE")) {
      return {
        error:
          "The trailer isn't free for those extra dates — something else is booked. Check the calendar.",
      }
    }
    if (message.includes("EXTENSION_NOT_LATER")) {
      return { error: "The new return date must be after the current one." }
    }
    if (message.includes("RENTAL_NOT_EXTENDABLE")) {
      return { error: "A completed or cancelled rental can't be extended." }
    }
    if (message.includes("RENTAL_NOT_FOUND")) {
      return { error: "That rental could not be found." }
    }
    return { error: "We couldn't extend this rental. Please try again." }
  }

  revalidatePath(`/admin/rentals/${parsed.data.rentalId}`)
  revalidatePath("/admin/rentals")
  revalidatePath("/admin/calendar")
  revalidatePath("/portal", "layout")
  return { success: "Rental extended." }
}

/** Updates the note the customer can see. Internal notes are separate. */
export async function updateRentalNotes(
  _prev: AdminRentalState,
  formData: FormData
): Promise<AdminRentalState> {
  const { user } = await assertPermission("rentals.edit")

  const parsed = z
    .object({
      rentalId: z.guid(),
      customerNotes: z.string().trim().max(2000).optional(),
      internalNotes: z.string().trim().max(2000).optional(),
    })
    .safeParse({
      rentalId: formData.get("rental_id"),
      customerNotes: formData.get("customer_notes") ?? "",
      internalNotes: formData.get("internal_notes") ?? "",
    })

  if (!parsed.success) return { error: "We couldn't save those notes." }

  const admin = createAdminClient()
  const { error } = await admin
    .from("rentals")
    .update({
      customer_notes: parsed.data.customerNotes || null,
      internal_notes: parsed.data.internalNotes || null,
      updated_by: user.id,
    })
    .eq("id", parsed.data.rentalId)

  if (error) {
    console.error("Rental notes update failed:", error.message)
    return { error: "We couldn't save those notes. Please try again." }
  }

  revalidatePath(`/admin/rentals/${parsed.data.rentalId}`)
  revalidatePath("/portal", "layout")
  return { success: "Notes saved." }
}
