"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { activityLog, auditLog } from "@/lib/db/logging"
import { estimateRental } from "@/lib/pricing/server"
import { formatEnumLabel } from "@/lib/utils/format"
import { quoteStatusEnum, quoteTypeEnum } from "@/lib/validation/quote"
import { classifyTransition } from "@/lib/quotes/status"
import type { Database } from "@/types/database"

export interface QuoteAdminState {
  error?: string
  success?: string
  /** Set when a legitimate-but-unusual status move needs explicit sign-off. */
  needsConfirmation?: {
    from: string
    to: string
    reason: string
  }
}

const createQuoteSchema = z
  .object({
    quote_type: quoteTypeEnum,
    customer_id: z.guid().optional().or(z.literal("")),
    lead_id: z.guid().optional().or(z.literal("")),
    trailer_id: z.guid().optional().or(z.literal("")),
    requested_start_date: z.iso.date().optional().or(z.literal("")),
    requested_end_date: z.iso.date().optional().or(z.literal("")),
    customer_message: z.string().max(5000).optional().or(z.literal("")),
    internal_notes: z.string().max(5000).optional().or(z.literal("")),
  })
  .refine(
    (data) =>
      !data.requested_start_date ||
      !data.requested_end_date ||
      data.requested_end_date >= data.requested_start_date,
    { message: "End date must be on or after the start date.", path: ["requested_end_date"] }
  )
  .refine((data) => Boolean(data.customer_id || data.lead_id), {
    message: "Select a customer or a lead for this quote.",
    path: ["customer_id"],
  })

/**
 * Creates a quote from the admin UI. Rental totals come from the pricing
 * engine — never from form input.
 */
export async function createQuote(
  _prev: QuoteAdminState,
  formData: FormData
): Promise<QuoteAdminState> {
  const { user } = await assertPermission("quotes.edit")

  const parsed = createQuoteSchema.safeParse({
    quote_type: formData.get("quote_type") ?? "rental",
    customer_id: formData.get("customer_id") ?? "",
    lead_id: formData.get("lead_id") ?? "",
    trailer_id: formData.get("trailer_id") ?? "",
    requested_start_date: formData.get("requested_start_date") ?? "",
    requested_end_date: formData.get("requested_end_date") ?? "",
    customer_message: formData.get("customer_message") ?? "",
    internal_notes: formData.get("internal_notes") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const { data: location } = await supabase
    .from("locations")
    .select("id")
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle()

  if (!location) {
    return { error: "No active location is configured." }
  }

  let subtotal = 0
  let feesTotal = 0
  let depositAmount = 0
  let total = 0
  const items: {
    item_type: string
    trailer_id: string | null
    description: string
    unit_price: number
    total: number
    sort_order: number
  }[] = []

  if (
    data.quote_type === "rental" &&
    data.trailer_id &&
    data.requested_start_date &&
    data.requested_end_date
  ) {
    const priced = await estimateRental({
      trailerId: data.trailer_id,
      startDate: data.requested_start_date,
      endDate: data.requested_end_date,
    })
    if (priced.ok) {
      const { estimate } = priced
      subtotal = estimate.subtotal
      feesTotal = estimate.feesTotal
      depositAmount = estimate.depositAmount
      total = estimate.total
      items.push({
        item_type: "rental",
        trailer_id: data.trailer_id,
        description: `Rental — ${estimate.rentalDays} day${estimate.rentalDays === 1 ? "" : "s"}`,
        unit_price: estimate.subtotal,
        total: estimate.subtotal,
        sort_order: 0,
      })
      estimate.fees.forEach((fee, index) => {
        items.push({
          item_type: "fee",
          trailer_id: null,
          description: fee.name,
          unit_price: fee.amount,
          total: fee.amount,
          sort_order: index + 1,
        })
      })
    }
  }

  if (data.quote_type === "sale" && data.trailer_id) {
    const { data: trailer } = await supabase
      .from("trailers")
      .select("id, name, sale_price")
      .eq("id", data.trailer_id)
      .maybeSingle()
    const price = Number(trailer?.sale_price ?? 0)
    if (trailer && price > 0) {
      subtotal = price
      total = price
      items.push({
        item_type: "sale",
        trailer_id: trailer.id,
        description: `${trailer.name} — purchase`,
        unit_price: price,
        total: price,
        sort_order: 0,
      })
    }
  }

  const { data: quote, error } = await supabase
    .from("quotes")
    .insert({
      customer_id: data.customer_id || null,
      lead_id: data.lead_id || null,
      location_id: location.id,
      quote_type: data.quote_type,
      trailer_id: data.trailer_id || null,
      requested_start_date: data.requested_start_date || null,
      requested_end_date: data.requested_end_date || null,
      subtotal,
      fees_total: feesTotal,
      deposit_amount: depositAmount,
      total,
      status: "draft",
      customer_message: data.customer_message || null,
      internal_notes: data.internal_notes || null,
      created_by: user.id,
    })
    .select("id, quote_number")
    .single()

  if (error || !quote) {
    console.error("Quote create failed:", error?.message)
    return { error: "We couldn't create this quote. Please try again." }
  }

  if (items.length > 0) {
    await supabase
      .from("quote_items")
      .insert(items.map((item) => ({ ...item, quote_id: quote.id, quantity: 1 })))
  }

  await auditLog({
    action: "quote.created",
    entityType: "quote",
    entityId: quote.id,
    newValues: { quote_number: quote.quote_number, quote_type: data.quote_type, total },
  })
  await activityLog({
    entityType: "quote",
    entityId: quote.id,
    activityType: "created",
    description: `Quote ${quote.quote_number} created.`,
  })

  revalidatePath("/admin/quotes")
  redirect(`/admin/quotes/${quote.id}`)
}

const updateQuoteSchema = z.object({
  status: quoteStatusEnum,
  internal_notes: z.string().max(5000).optional().or(z.literal("")),
})

type QuoteTimestampColumn = "sent_at" | "viewed_at" | "accepted_at" | "rejected_at"

const TIMESTAMP_BY_STATUS: Partial<Record<string, QuoteTimestampColumn>> = {
  sent: "sent_at",
  viewed: "viewed_at",
  accepted: "accepted_at",
  rejected: "rejected_at",
}

export async function updateQuote(
  quoteId: string,
  _prev: QuoteAdminState,
  formData: FormData
): Promise<QuoteAdminState> {
  await assertPermission("quotes.edit")

  const parsed = updateQuoteSchema.safeParse({
    status: formData.get("status"),
    internal_notes: formData.get("internal_notes") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("quotes")
    .select("*")
    .eq("id", quoteId)
    .maybeSingle()

  if (!previous) return { error: "Quote not found." }

  // Enforce the transition rules server-side. The UI hides blocked options and
  // prompts for guarded ones, but neither can be relied on.
  const verdict = classifyTransition(previous.status, parsed.data.status)

  if (verdict.kind === "blocked") {
    return { error: verdict.reason }
  }

  if (
    verdict.kind === "needs_confirmation" &&
    formData.get("confirm_transition") !== "1"
  ) {
    return {
      needsConfirmation: {
        from: previous.status,
        to: parsed.data.status,
        reason: verdict.reason,
      },
    }
  }

  const update: Database["public"]["Tables"]["quotes"]["Update"] = {
    status: parsed.data.status,
    internal_notes: parsed.data.internal_notes || null,
  }

  // Stamp the lifecycle timestamp the first time a status is reached.
  const timestampColumn = TIMESTAMP_BY_STATUS[parsed.data.status]
  if (
    timestampColumn &&
    previous.status !== parsed.data.status &&
    !previous[timestampColumn as keyof typeof previous]
  ) {
    update[timestampColumn] = new Date().toISOString()
  }

  const { error } = await supabase.from("quotes").update(update).eq("id", quoteId)

  if (error) {
    console.error("Quote update failed:", error.message)
    return { error: "We couldn't save your changes. Please try again." }
  }

  if (previous.status !== parsed.data.status) {
    const guarded = verdict.kind === "needs_confirmation"

    await auditLog({
      action: "quote.status_changed",
      entityType: "quote",
      entityId: quoteId,
      previousValues: { status: previous.status },
      newValues: { status: parsed.data.status, guarded_transition: guarded },
    })
    await activityLog({
      entityType: "quote",
      entityId: quoteId,
      activityType: "status_change",
      description: guarded
        ? `Quote status moved back from ${formatEnumLabel(previous.status)} to ${formatEnumLabel(parsed.data.status)} after confirmation.`
        : `Quote status changed from ${formatEnumLabel(previous.status)} to ${formatEnumLabel(parsed.data.status)}.`,
    })
  } else {
    await auditLog({
      action: "quote.updated",
      entityType: "quote",
      entityId: quoteId,
      previousValues: { internal_notes: previous.internal_notes },
      newValues: { internal_notes: update.internal_notes },
    })
  }

  revalidatePath("/admin/quotes")
  revalidatePath(`/admin/quotes/${quoteId}`)
  return { success: "Quote updated." }
}
