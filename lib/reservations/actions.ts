"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { priceReservation, applyReservationPricing } from "@/lib/pricing/reservation"
import {
  getAccessibleReservation,
  holdHasExpired,
} from "@/lib/reservations/access"
import {
  clearReservationCookie,
  setReservationCookie,
} from "@/lib/reservations/session"
import { rentalWindowFromDates } from "@/lib/availability/rental-window"

export interface ReservationActionState {
  error?: string
  success?: string
  reservationId?: string
}

/**
 * Customer-facing messages only. Database sentinels are mapped to something a
 * customer can act on; SQL, table names and RPC internals never reach the page.
 */
function messageForConflict(raw: string | undefined): string {
  const text = raw ?? ""
  if (text.includes("UNAVAILABLE")) {
    return "That trailer is no longer available for those dates. Please choose different dates."
  }
  if (text.includes("BELOW_MINIMUM_DAYS")) {
    return "That rental is shorter than this trailer's minimum hire period."
  }
  if (text.includes("TRAILER_NOT_RENTABLE") || text.includes("TRAILER_NOT_AVAILABLE")) {
    return "This trailer is not available to reserve right now."
  }
  if (text.includes("TRAILER_NOT_FOUND")) {
    return "We couldn't find that trailer."
  }
  if (text.includes("INVALID_RANGE")) {
    return "Please choose an end date after the start date."
  }
  return "We couldn't hold those dates. Please try again."
}

const startSchema = z.object({
  trailerId: z.guid("Choose a trailer."),
  startDate: z.iso.date("Choose a start date."),
  endDate: z.iso.date("Choose an end date."),
})

/**
 * Step 1: take the hold.
 *
 * The hold is created by the atomic RPC, then priced by the server-side engine.
 * No amount is accepted from the form — the only inputs are a trailer and two
 * dates, so a tampered payload cannot influence what the customer is charged.
 */
export async function startReservation(
  _prev: ReservationActionState,
  formData: FormData
): Promise<ReservationActionState> {
  const parsed = startSchema.safeParse({
    trailerId: formData.get("trailer_id"),
    startDate: formData.get("start_date"),
    endDate: formData.get("end_date"),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your dates." }
  }

  const { start, end } = rentalWindowFromDates(
    parsed.data.startDate,
    parsed.data.endDate
  )

  const admin = createAdminClient()

  // Sweep first so an abandoned checkout elsewhere does not make this trailer
  // look busy when it is actually free.
  await admin.rpc("expire_stale_reservations")

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let customerId: string | null = null
  if (user) {
    const { data: customer } = await admin
      .from("customers")
      .select("id")
      .eq("auth_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle()
    customerId = customer?.id ?? null
  }

  const { data, error } = await admin
    .rpc("create_reservation_hold", {
      p_trailer_id: parsed.data.trailerId,
      p_start_at: start.toISOString(),
      p_end_at: end.toISOString(),
      p_customer_id: customerId ?? undefined,
      p_actor: user?.id ?? undefined,
      p_customer_facing: true,
      p_source: "website",
    })
    .single()

  if (error || !data) {
    console.error("Reservation hold failed:", error?.message)
    return { error: messageForConflict(error?.message) }
  }

  const pricing = await priceReservation({
    trailerId: parsed.data.trailerId,
    startAt: start,
    endAt: end,
    fulfillment: "pickup",
  })

  if (pricing.ok) {
    await applyReservationPricing(data.reservation_id, pricing.pricing)
  } else {
    console.error("Reservation pricing failed:", pricing.reason)
  }

  await setReservationCookie(data.reservation_id)

  const { data: trailer } = await admin
    .from("trailers")
    .select("slug")
    .eq("id", parsed.data.trailerId)
    .maybeSingle()

  redirect(`/reserve/${trailer?.slug ?? ""}?step=delivery`)
}

const fulfillmentSchema = z.object({
  fulfillment: z.enum(["pickup", "delivery"]),
  addressId: z.union([z.guid(), z.literal("")]).optional(),
  miles: z.union([z.coerce.number().min(0).max(2000), z.literal("")]).optional(),
})

/**
 * Step 2: pickup or delivery.
 *
 * Re-prices from scratch afterwards, because delivery changes the total and the
 * customer must review a figure the server produced.
 */
export async function setReservationFulfillment(
  _prev: ReservationActionState,
  formData: FormData
): Promise<ReservationActionState> {
  const reservation = await getAccessibleReservation(
    String(formData.get("reservation_id") ?? "") || null
  )

  if (!reservation) {
    return { error: "We couldn't find your reservation. Please start again." }
  }
  if (holdHasExpired(reservation)) {
    return {
      error:
        "Your reservation hold expired. Please check availability again.",
    }
  }

  const parsed = fulfillmentSchema.safeParse({
    fulfillment: formData.get("fulfillment"),
    addressId: formData.get("address_id") ?? "",
    miles: formData.get("miles") ?? "",
  })

  if (!parsed.success) {
    return { error: "Choose pickup or delivery." }
  }

  const isDelivery = parsed.data.fulfillment === "delivery"
  const miles =
    typeof parsed.data.miles === "number" ? parsed.data.miles : null

  if (isDelivery && (miles === null || miles <= 0)) {
    return {
      error:
        "Enter the delivery distance in miles so we can price delivery accurately.",
    }
  }

  const admin = createAdminClient()

  // An address may only be attached if it belongs to this reservation's
  // customer; otherwise a crafted id could point at someone else's address.
  let addressId: string | null = null
  if (isDelivery && parsed.data.addressId && reservation.customer_id) {
    const { data: address } = await admin
      .from("customer_addresses")
      .select("id")
      .eq("id", parsed.data.addressId)
      .eq("customer_id", reservation.customer_id)
      .maybeSingle()
    addressId = address?.id ?? null
  }

  const { error } = await admin
    .from("reservations")
    .update({
      pickup_or_delivery: parsed.data.fulfillment,
      delivery_address_id: addressId,
      delivery_miles: isDelivery ? miles : null,
      current_step: "customer",
      completed_steps: mergeSteps(reservation.completed_steps, "delivery"),
    })
    .eq("id", reservation.id)

  if (error) {
    console.error("Fulfillment update failed:", error.message)
    return { error: "We couldn't save that choice. Please try again." }
  }

  const pricing = await priceReservation({
    trailerId: reservation.trailer_id,
    startAt: reservation.start_at,
    endAt: reservation.end_at,
    fulfillment: parsed.data.fulfillment,
    deliveryMiles: miles,
  })

  if (pricing.ok) {
    await applyReservationPricing(reservation.id, pricing.pricing)
  }

  revalidatePath("/reserve", "layout")
  return { success: "Saved.", reservationId: reservation.id }
}

function mergeSteps(existing: string[] | null, step: string): string[] {
  const steps = new Set(existing ?? [])
  steps.add(step)
  return [...steps]
}

/**
 * Links the in-progress reservation to the signed-in user's customer record,
 * creating that record only if the user genuinely has none.
 *
 * Duplicate customers are the failure mode here: a returning customer who signs
 * up again must not end up with a second record. Matching is by auth user first,
 * then by normalized email, before anything is created.
 */
export async function claimReservationForCurrentUser(): Promise<
  ReservationActionState
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: "Please sign in to continue." }
  }

  const reservation = await getAccessibleReservation()
  if (!reservation) {
    return { error: "We couldn't find your reservation. Please start again." }
  }
  if (holdHasExpired(reservation)) {
    return {
      error: "Your reservation hold expired. Please check availability again.",
    }
  }

  const admin = createAdminClient()
  const customerId = await resolveCustomerForUser(user.id, user.email ?? null)

  if (!customerId) {
    return { error: "We couldn't set up your account details. Please try again." }
  }

  if (reservation.customer_id && reservation.customer_id !== customerId) {
    // Someone else's reservation already owns this row; refuse rather than
    // silently reassigning it.
    return { error: "This reservation belongs to a different account." }
  }

  const { error } = await admin
    .from("reservations")
    .update({
      customer_id: customerId,
      current_step: "documents",
      completed_steps: mergeSteps(reservation.completed_steps, "customer"),
      updated_by: user.id,
    })
    .eq("id", reservation.id)

  if (error) {
    console.error("Reservation claim failed:", error.message)
    return { error: "We couldn't attach this reservation to your account." }
  }

  revalidatePath("/reserve", "layout")
  revalidatePath("/portal", "layout")
  return { success: "Reservation linked to your account.", reservationId: reservation.id }
}

/**
 * Finds or creates the customer record for an auth user.
 *
 * Order matters: an existing link wins, then an existing record with the same
 * normalized email is adopted (the common "enquired first, signed up later"
 * path), and only then is a record created. Without the email step, every
 * returning customer would accumulate a duplicate.
 */
export async function resolveCustomerForUser(
  userId: string,
  email: string | null
): Promise<string | null> {
  const admin = createAdminClient()

  const { data: linked } = await admin
    .from("customers")
    .select("id")
    .eq("auth_user_id", userId)
    .is("deleted_at", null)
    .maybeSingle()

  if (linked) return linked.id

  if (email) {
    const { data: byEmail } = await admin
      .from("customers")
      .select("id, auth_user_id")
      .eq("normalized_email", email.trim().toLowerCase())
      .is("deleted_at", null)
      .order("created_at")
      .limit(1)
      .maybeSingle()

    // Only adopt a record that is not already claimed by a different account.
    if (byEmail && !byEmail.auth_user_id) {
      const { error } = await admin
        .from("customers")
        .update({ auth_user_id: userId })
        .eq("id", byEmail.id)
      if (!error) return byEmail.id
    }
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("first_name, last_name, email, phone")
    .eq("id", userId)
    .maybeSingle()

  const { data: created, error: createError } = await admin
    .from("customers")
    .insert({
      auth_user_id: userId,
      customer_type: "individual",
      first_name: profile?.first_name ?? null,
      last_name: profile?.last_name ?? null,
      email: profile?.email ?? email,
      phone: profile?.phone ?? null,
      status: "active",
      source: "website",
      lead_source: "website",
    })
    .select("id")
    .single()

  if (createError || !created) {
    console.error("Customer creation failed:", createError?.message)
    return null
  }

  return created.id
}

const customerDetailsSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name.").max(100),
  lastName: z.string().trim().min(1, "Enter your last name.").max(100),
  companyName: z.string().trim().max(200).optional(),
  email: z.email("Enter a valid email address."),
  phone: z.string().trim().min(7, "Enter a contact phone number.").max(40),
  preferredContactMethod: z.enum(["email", "phone", "sms"]).optional(),
})

/**
 * Saves the customer's own contact details during the flow.
 *
 * Writes only the fields a customer legitimately owns. Internal notes, CRM
 * identifiers, sync state and status are never touched here, so a crafted
 * payload cannot reach them — they are simply not in the update.
 */
export async function updateReservationCustomer(
  _prev: ReservationActionState,
  formData: FormData
): Promise<ReservationActionState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: "Please sign in to continue." }

  const reservation = await getAccessibleReservation()
  if (!reservation) {
    return { error: "We couldn't find your reservation. Please start again." }
  }
  if (holdHasExpired(reservation)) {
    return {
      error: "Your reservation hold expired. Please check availability again.",
    }
  }
  if (!reservation.customer_id) {
    return { error: "Please sign in before saving your details." }
  }

  const parsed = customerDetailsSchema.safeParse({
    firstName: formData.get("first_name"),
    lastName: formData.get("last_name"),
    companyName: formData.get("company_name") ?? "",
    email: formData.get("email"),
    phone: formData.get("phone"),
    preferredContactMethod:
      String(formData.get("preferred_contact_method") ?? "") || undefined,
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details." }
  }

  const admin = createAdminClient()
  const { error } = await admin
    .from("customers")
    .update({
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      company_name: parsed.data.companyName || null,
      email: parsed.data.email,
      phone: parsed.data.phone,
      preferred_contact_method: parsed.data.preferredContactMethod ?? null,
      // A business name implies a business customer; otherwise leave the type
      // as-is rather than downgrading a record staff may have classified.
      ...(parsed.data.companyName ? { customer_type: "business" as const } : {}),
      updated_by: user.id,
    })
    .eq("id", reservation.customer_id)

  if (error) {
    console.error("Customer details update failed:", error.message)
    return { error: "We couldn't save your details. Please try again." }
  }

  await admin
    .from("reservations")
    .update({
      current_step: "documents",
      completed_steps: mergeSteps(reservation.completed_steps, "customer"),
    })
    .eq("id", reservation.id)

  revalidatePath("/reserve", "layout")
  revalidatePath("/portal", "layout")
  return { success: "Details saved.", reservationId: reservation.id }
}

/**
 * Rent Again: a fresh reservation for a trailer the customer has rented before.
 *
 * Copies only what is still true — the trailer, the customer, their delivery
 * preference. Dates, totals, status and the old reservation link are all
 * deliberately not carried over: they described a rental that has finished.
 * Availability and pricing are recomputed from scratch, and previously approved
 * documents are reused only because they are checked for expiry at readiness
 * time, not because they were once accepted.
 */
export async function startRentAgain(
  _prev: ReservationActionState,
  formData: FormData
): Promise<ReservationActionState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { error: "Please sign in to rent again." }

  const parsed = z
    .object({
      rentalId: z.guid("Choose a rental."),
      startDate: z.iso.date("Choose a start date."),
      endDate: z.iso.date("Choose an end date."),
    })
    .safeParse({
      rentalId: formData.get("rental_id"),
      startDate: formData.get("start_date"),
      endDate: formData.get("end_date"),
    })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your dates." }
  }

  const admin = createAdminClient()
  const customerId = await resolveCustomerForUser(user.id, user.email ?? null)
  if (!customerId) {
    return { error: "We couldn't find your account details." }
  }

  // Ownership check: the rental must belong to this customer, or a crafted id
  // would let anyone seed a reservation from someone else's history.
  const { data: rental } = await admin
    .from("rentals")
    .select(
      "id, trailer_id, customer_id, pickup_or_delivery, delivery_address_id, delivery_miles, trailers(slug)"
    )
    .eq("id", parsed.data.rentalId)
    .eq("customer_id", customerId)
    .is("deleted_at", null)
    .maybeSingle()

  if (!rental) {
    return { error: "We couldn't find that rental on your account." }
  }

  const { start, end } = rentalWindowFromDates(
    parsed.data.startDate,
    parsed.data.endDate
  )

  await admin.rpc("expire_stale_reservations", {
    p_trailer_id: rental.trailer_id,
  })

  const { data, error } = await admin
    .rpc("create_reservation_hold", {
      p_trailer_id: rental.trailer_id,
      p_start_at: start.toISOString(),
      p_end_at: end.toISOString(),
      p_customer_id: customerId,
      p_fulfillment: rental.pickup_or_delivery,
      p_delivery_address_id: rental.delivery_address_id ?? undefined,
      p_delivery_miles: rental.delivery_miles ?? undefined,
      p_actor: user.id,
      p_customer_facing: true,
      p_source: "repeat_customer",
    })
    .single()

  if (error || !data) {
    console.error("Rent again hold failed:", error?.message)
    return { error: messageForConflict(error?.message) }
  }

  const pricing = await priceReservation({
    trailerId: rental.trailer_id,
    startAt: start,
    endAt: end,
    fulfillment: rental.pickup_or_delivery,
    deliveryMiles: rental.delivery_miles,
  })

  if (pricing.ok) {
    await applyReservationPricing(data.reservation_id, pricing.pricing)
  }

  await admin.from("activity_logs").insert({
    entity_type: "reservation",
    entity_id: data.reservation_id,
    activity_type: "rent_again",
    description: "Reservation started from a previous rental.",
    user_id: user.id,
    metadata: { previous_rental_id: rental.id },
  })

  await setReservationCookie(data.reservation_id)

  const slug = (rental.trailers as { slug: string } | null)?.slug ?? ""
  redirect(`/reserve/${slug}/delivery`)
}

/** Final step: move the hold into the workflow that leads to confirmation. */
export async function submitReservation(): Promise<ReservationActionState> {
  const reservation = await getAccessibleReservation()

  if (!reservation) {
    return { error: "We couldn't find your reservation. Please start again." }
  }
  if (holdHasExpired(reservation)) {
    return {
      error: "Your reservation hold expired. Please check availability again.",
    }
  }
  if (!reservation.customer_id) {
    return { error: "Please sign in before submitting your reservation." }
  }

  const admin = createAdminClient()

  const requiresDocuments = await settingIsTrue("reservation_requires_documents")
  const requiresApproval = await settingIsTrue("reservation_requires_approval")

  const { data: readiness } = await admin.rpc("booking_readiness", {
    p_customer_id: reservation.customer_id,
    p_approval_status: reservation.approval_status,
    p_deposit_status: reservation.deposit_status,
    p_start_at: reservation.start_at,
  })

  const state = (readiness ?? {}) as Record<string, unknown>
  const documentsSatisfied =
    !requiresDocuments ||
    (state.drivers_license === "approved" && state.insurance === "approved")

  // The next state is derived from what is actually outstanding, so the customer
  // is never told "awaiting approval" while their licence is still missing.
  const nextStatus = !documentsSatisfied
    ? "awaiting_documents"
    : requiresApproval
      ? "awaiting_approval"
      : "confirmed"

  const { error } = await admin
    .from("reservations")
    .update({
      reservation_status: nextStatus,
      hold_expires_at: null,
      current_step: "confirmation",
      completed_steps: mergeSteps(reservation.completed_steps, "review"),
    })
    .eq("id", reservation.id)

  if (error) {
    console.error("Reservation submit failed:", error.message)
    return { error: "We couldn't submit your reservation. Please try again." }
  }

  await admin.from("reservation_status_history").insert({
    reservation_id: reservation.id,
    previous_status: reservation.reservation_status,
    new_status: nextStatus,
    reason: "Submitted by customer",
  })

  await admin.from("activity_logs").insert({
    entity_type: "reservation",
    entity_id: reservation.id,
    activity_type: "submitted",
    description: `Reservation submitted by customer; now ${nextStatus.replace(/_/g, " ")}.`,
  })

  revalidatePath("/reserve", "layout")
  revalidatePath("/portal", "layout")
  return { success: "Reservation submitted.", reservationId: reservation.id }
}

/** Customer abandons the hold, releasing the trailer immediately. */
export async function cancelReservationHold(): Promise<ReservationActionState> {
  const reservation = await getAccessibleReservation()
  if (!reservation) {
    return { error: "We couldn't find your reservation." }
  }

  const admin = createAdminClient()

  await admin
    .from("reservations")
    .update({ reservation_status: "cancelled", hold_expires_at: null })
    .eq("id", reservation.id)

  // Release the block in the same breath, or the trailer stays unavailable.
  await admin
    .from("trailer_availability_blocks")
    .update({ status: "cancelled" })
    .eq("related_entity_type", "reservation")
    .eq("related_entity_id", reservation.id)
    .eq("status", "active")

  await admin.from("reservation_status_history").insert({
    reservation_id: reservation.id,
    previous_status: reservation.reservation_status,
    new_status: "cancelled",
    reason: "Cancelled by customer",
  })

  await clearReservationCookie()
  revalidatePath("/reserve", "layout")
  return { success: "Reservation cancelled." }
}

async function settingIsTrue(key: string): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin
    .from("system_settings")
    .select("value")
    .eq("key", key)
    .maybeSingle()
  return data?.value !== false
}
