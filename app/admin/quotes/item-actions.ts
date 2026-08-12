"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { activityLog, auditLog } from "@/lib/db/logging"
import { calculateQuoteTotals, lineTotal } from "@/lib/quotes/totals"
import { formatCurrency } from "@/lib/utils/format"

export interface QuoteItemState {
  error?: string
  success?: string
}

const itemSchema = z.object({
  item_type: z.enum([
    "rental",
    "sale",
    "fee",
    "delivery",
    "equipment",
    "discount",
    "custom_build",
    "other",
  ]),
  description: z.string().trim().min(1, "A description is required.").max(500),
  quantity: z.coerce.number().positive("Quantity must be greater than zero."),
  unit_price: z.coerce.number().min(0, "Unit price cannot be negative."),
  discount: z.coerce.number().min(0, "Discount cannot be negative.").default(0),
  tax: z.coerce.number().min(0, "Tax cannot be negative.").default(0),
  trailer_id: z.guid().optional().or(z.literal("")),
})

/**
 * Recomputes and persists a quote's totals from its stored line items.
 *
 * Every mutation to a quote's items funnels through here, so the stored totals
 * can never drift from the lines that justify them — and no client-supplied
 * figure is ever written.
 */
async function recalculateQuote(quoteId: string) {
  const supabase = await createClient()

  const [{ data: items }, { data: quote }] = await Promise.all([
    supabase
      .from("quote_items")
      .select("item_type, quantity, unit_price, discount, tax")
      .eq("quote_id", quoteId),
    supabase
      .from("quotes")
      .select("deposit_amount")
      .eq("id", quoteId)
      .maybeSingle(),
  ])

  const totals = calculateQuoteTotals(
    (items ?? []).map((item) => ({
      item_type: item.item_type,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      discount: Number(item.discount),
      tax: Number(item.tax),
    })),
    Number(quote?.deposit_amount ?? 0)
  )

  const { error } = await supabase
    .from("quotes")
    .update({
      subtotal: totals.subtotal,
      discount_total: totals.discountTotal,
      tax_total: totals.taxTotal,
      fees_total: totals.feesTotal,
      total: totals.total,
    })
    .eq("id", quoteId)

  if (error) {
    console.error("Quote recalculation failed:", error.message)
  }

  return totals
}

/** Blocks edits to quotes whose commercial terms are already settled. */
async function assertQuoteEditable(quoteId: string) {
  const supabase = await createClient()
  const { data: quote } = await supabase
    .from("quotes")
    .select("status")
    .eq("id", quoteId)
    .maybeSingle()

  if (!quote) return { ok: false as const, error: "Quote not found." }

  if (quote.status === "converted") {
    return {
      ok: false as const,
      error:
        "This quote has been converted and its line items are locked. Create a new quote for changes.",
    }
  }
  if (quote.status === "accepted") {
    return {
      ok: false as const,
      error:
        "This quote was accepted by the customer. Move it back to Preparing before changing the line items.",
    }
  }

  return { ok: true as const }
}

export async function addQuoteItem(
  quoteId: string,
  _prev: QuoteItemState,
  formData: FormData
): Promise<QuoteItemState> {
  await assertPermission("quotes.edit")

  const editable = await assertQuoteEditable(quoteId)
  if (!editable.ok) return { error: editable.error }

  const parsed = itemSchema.safeParse({
    item_type: formData.get("item_type") ?? "fee",
    description: formData.get("description") ?? "",
    quantity: formData.get("quantity") ?? 1,
    unit_price: formData.get("unit_price") ?? 0,
    discount: formData.get("discount") ?? 0,
    tax: formData.get("tax") ?? 0,
    trailer_id: formData.get("trailer_id") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the line item." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const { count } = await supabase
    .from("quote_items")
    .select("id", { count: "exact", head: true })
    .eq("quote_id", quoteId)

  const { error } = await supabase.from("quote_items").insert({
    quote_id: quoteId,
    item_type: data.item_type,
    trailer_id: data.trailer_id || null,
    description: data.description,
    quantity: data.quantity,
    unit_price: data.unit_price,
    discount: data.discount,
    tax: data.tax,
    total: lineTotal(data),
    sort_order: count ?? 0,
  })

  if (error) {
    console.error("Quote item insert failed:", error.message)
    return { error: "We couldn't add that line item. Please try again." }
  }

  const totals = await recalculateQuote(quoteId)

  await auditLog({
    action: "quote.item_added",
    entityType: "quote",
    entityId: quoteId,
    newValues: { description: data.description, total: lineTotal(data) },
  })
  await activityLog({
    entityType: "quote",
    entityId: quoteId,
    activityType: "item_added",
    description: `Line item added: ${data.description} (${formatCurrency(lineTotal(data))}). Quote total is now ${formatCurrency(totals.total)}.`,
  })

  revalidatePath(`/admin/quotes/${quoteId}`)
  return { success: "Line item added." }
}

export async function updateQuoteItem(
  quoteId: string,
  itemId: string,
  _prev: QuoteItemState,
  formData: FormData
): Promise<QuoteItemState> {
  await assertPermission("quotes.edit")

  const editable = await assertQuoteEditable(quoteId)
  if (!editable.ok) return { error: editable.error }

  const parsed = itemSchema.safeParse({
    item_type: formData.get("item_type") ?? "fee",
    description: formData.get("description") ?? "",
    quantity: formData.get("quantity") ?? 1,
    unit_price: formData.get("unit_price") ?? 0,
    discount: formData.get("discount") ?? 0,
    tax: formData.get("tax") ?? 0,
    trailer_id: formData.get("trailer_id") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the line item." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const { data: previous } = await supabase
    .from("quote_items")
    .select("*")
    .eq("id", itemId)
    .eq("quote_id", quoteId)
    .maybeSingle()

  const { error } = await supabase
    .from("quote_items")
    .update({
      item_type: data.item_type,
      trailer_id: data.trailer_id || null,
      description: data.description,
      quantity: data.quantity,
      unit_price: data.unit_price,
      discount: data.discount,
      tax: data.tax,
      total: lineTotal(data),
    })
    .eq("id", itemId)
    .eq("quote_id", quoteId)

  if (error) {
    console.error("Quote item update failed:", error.message)
    return { error: "We couldn't save that line item. Please try again." }
  }

  const totals = await recalculateQuote(quoteId)

  await auditLog({
    action: "quote.item_updated",
    entityType: "quote",
    entityId: quoteId,
    previousValues: previous ?? null,
    newValues: { ...data, total: lineTotal(data) },
  })
  await activityLog({
    entityType: "quote",
    entityId: quoteId,
    activityType: "item_updated",
    description: `Line item updated: ${data.description}. Quote total is now ${formatCurrency(totals.total)}.`,
  })

  revalidatePath(`/admin/quotes/${quoteId}`)
  return { success: "Line item updated." }
}

export async function removeQuoteItem(quoteId: string, itemId: string) {
  await assertPermission("quotes.edit")

  const editable = await assertQuoteEditable(quoteId)
  if (!editable.ok) return

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("quote_items")
    .select("*")
    .eq("id", itemId)
    .eq("quote_id", quoteId)
    .maybeSingle()

  const { error } = await supabase
    .from("quote_items")
    .delete()
    .eq("id", itemId)
    .eq("quote_id", quoteId)

  if (error) {
    console.error("Quote item delete failed:", error.message)
    return
  }

  const totals = await recalculateQuote(quoteId)

  await auditLog({
    action: "quote.item_removed",
    entityType: "quote",
    entityId: quoteId,
    previousValues: previous ?? null,
  })
  await activityLog({
    entityType: "quote",
    entityId: quoteId,
    activityType: "item_removed",
    description: `Line item removed: ${previous?.description ?? "item"}. Quote total is now ${formatCurrency(totals.total)}.`,
  })

  revalidatePath(`/admin/quotes/${quoteId}`)
}

// ---------------------------------------------------------------------------
// Deposit and expiration
// ---------------------------------------------------------------------------
const termsSchema = z
  .object({
    deposit_amount: z.coerce.number().min(0, "Deposit cannot be negative."),
    expires_at: z.iso.date().optional().or(z.literal("")),
  })
  .refine(
    (data) => !data.expires_at || data.expires_at >= new Date().toISOString().slice(0, 10),
    { message: "Expiry date cannot be in the past.", path: ["expires_at"] }
  )

export async function updateQuoteTerms(
  quoteId: string,
  _prev: QuoteItemState,
  formData: FormData
): Promise<QuoteItemState> {
  await assertPermission("quotes.edit")

  const parsed = termsSchema.safeParse({
    deposit_amount: formData.get("deposit_amount") ?? 0,
    expires_at: formData.get("expires_at") ?? "",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the values." }
  }

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("quotes")
    .select("deposit_amount, expires_at")
    .eq("id", quoteId)
    .maybeSingle()

  const { error } = await supabase
    .from("quotes")
    .update({
      deposit_amount: parsed.data.deposit_amount,
      expires_at: parsed.data.expires_at
        ? new Date(`${parsed.data.expires_at}T23:59:59`).toISOString()
        : null,
    })
    .eq("id", quoteId)

  if (error) {
    console.error("Quote terms update failed:", error.message)
    return { error: "We couldn't save those changes. Please try again." }
  }

  // The deposit feeds the total, so recalculate after changing it.
  const totals = await recalculateQuote(quoteId)

  await auditLog({
    action: "quote.terms_updated",
    entityType: "quote",
    entityId: quoteId,
    previousValues: previous ?? null,
    newValues: parsed.data,
  })
  await activityLog({
    entityType: "quote",
    entityId: quoteId,
    activityType: "updated",
    description: `Deposit and expiry updated. Quote total is now ${formatCurrency(totals.total)}.`,
  })

  revalidatePath(`/admin/quotes/${quoteId}`)
  return { success: "Quote terms updated." }
}

/** Re-derives totals on demand, for fixing a quote whose figures look stale. */
export async function recalculateQuoteTotals(quoteId: string) {
  await assertPermission("quotes.edit")
  const totals = await recalculateQuote(quoteId)

  await activityLog({
    entityType: "quote",
    entityId: quoteId,
    activityType: "recalculated",
    description: `Totals recalculated from line items: ${formatCurrency(totals.total)}.`,
  })

  revalidatePath(`/admin/quotes/${quoteId}`)
}
