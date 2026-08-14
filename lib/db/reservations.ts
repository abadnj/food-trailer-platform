import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import type { Database } from "@/types/database"

/**
 * Shared reservation/rental reads.
 *
 * Centralised so the flow, the portal and the admin screens ask the same
 * questions the same way — three copies of "which statuses count as active"
 * would drift apart, and the drift would be invisible until a customer saw a
 * reservation the admin list did not.
 */

export type ReservationStatus =
  Database["public"]["Enums"]["reservation_status"]
export type RentalStatus = Database["public"]["Enums"]["rental_status"]

/** Statuses a customer is still working through. */
export const IN_PROGRESS_RESERVATION_STATUSES = [
  "draft",
  "temporary_hold",
  "awaiting_documents",
  "awaiting_contract",
  "awaiting_payment",
  "awaiting_approval",
] as const satisfies readonly ReservationStatus[]

/** Statuses that occupy a trailer — must match reservation_occupies_trailer(). */
export const OCCUPYING_RESERVATION_STATUSES = [
  ...IN_PROGRESS_RESERVATION_STATUSES.filter((s) => s !== "draft"),
  "confirmed",
] as const

export const CLOSED_RESERVATION_STATUSES = [
  "expired",
  "cancelled",
  "converted",
] as const satisfies readonly ReservationStatus[]

export const ACTIVE_RENTAL_STATUSES = [
  "approved",
  "confirmed",
  "ready_for_pickup",
  "ready_for_delivery",
  "active",
  "extension_requested",
  "overdue",
  "return_pending",
  "inspection_pending",
] as const satisfies readonly RentalStatus[]

/** The select used everywhere a reservation is shown with its context. */
export const RESERVATION_DETAIL_SELECT = `
  *,
  trailers(id, name, slug, unit_number, status, daily_rate),
  customers(id, first_name, last_name, company_name, email, phone),
  locations(id, name, address_line_1, city, state, postal_code),
  customer_addresses(id, label, address_line_1, address_line_2, city, state, postal_code)
` as const

export const RENTAL_DETAIL_SELECT = `
  *,
  trailers(id, name, slug, unit_number),
  customers(id, first_name, last_name, company_name, email, phone),
  locations!rentals_location_id_fkey(id, name, address_line_1, city, state, postal_code),
  customer_addresses(id, label, address_line_1, city, state, postal_code)
` as const

export interface ReadinessState {
  customer_details: string
  drivers_license: string
  insurance: string
  deposit: string
  approval: string
  documents_required: boolean
  ready_for_release: boolean
}

/**
 * Booking readiness, always derived by the database function.
 *
 * Never cached and never stored: an approved licence can expire between one page
 * view and the next, and a stale "ready" flag is how a trailer gets released to
 * someone who is no longer covered.
 */
export async function loadReadiness(input: {
  customerId: string | null
  approvalStatus: Database["public"]["Enums"]["approval_status"]
  depositStatus: Database["public"]["Enums"]["deposit_status"]
  startAt: string
}): Promise<ReadinessState | null> {
  if (!input.customerId) return null

  const admin = createAdminClient()
  const { data, error } = await admin.rpc("booking_readiness", {
    p_customer_id: input.customerId,
    p_approval_status: input.approvalStatus,
    p_deposit_status: input.depositStatus,
    p_start_at: input.startAt,
  })

  if (error || !data) return null
  return data as unknown as ReadinessState
}

/** Documents for a customer, newest version of each type first. */
export async function loadCustomerDocuments(customerId: string) {
  const admin = createAdminClient()
  const { data } = await admin
    .from("customer_documents")
    .select(
      "id, document_type, status, verification_status, expiration_date, issue_date, rejection_reason, original_filename, mime_type, file_size, version, created_at, reservation_id, rental_id"
    )
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })

  return data ?? []
}

export type CustomerDocument = Awaited<
  ReturnType<typeof loadCustomerDocuments>
>[number]
