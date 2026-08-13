import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import type { Json } from "@/types/database"
import { estimateRental } from "@/lib/pricing/server"
import {
  createOrReuseLead,
  findMatchingCustomer,
  getDefaultLocationId,
  type IntakeAttribution,
  type IntakeContact,
} from "@/lib/leads/intake"
import { systemActivityLog } from "@/lib/db/logging"
import type { QuoteRequestInput } from "@/lib/validation/quote"
import type { Database } from "@/types/database"

type LeadType = Database["public"]["Enums"]["lead_type"]

const LEAD_TYPE_BY_QUOTE: Record<QuoteRequestInput["quote_type"], LeadType> = {
  rental: "rental",
  sale: "trailer_sale",
  custom_build: "custom_build",
  general: "general",
}

export interface QuoteSubmissionResult {
  quoteNumber: string
  quoteId: string
}

/**
 * Handles a public quote request end to end: matches an existing customer,
 * creates or reuses a lead, creates the quote and its line items.
 *
 * Runs with the service role because anonymous visitors cannot write to
 * leads/quotes under RLS. All input has already been validated by the caller.
 */
/**
 * Confirms a trailer is genuinely offered to the public on the requested
 * channel.
 *
 * This runs before anything is written because the caller is anonymous and the
 * write uses the service role: without it, a hand-crafted request could attach
 * a quote to retired, hidden or not-for-sale inventory. The thrown message is
 * deliberately generic — it must not reveal whether an id exists.
 */
async function assertTrailerPubliclyOffered(
  trailerId: string,
  channel: "rental" | "sale"
): Promise<void> {
  const admin = createAdminClient()

  const { data: trailer } = await admin
    .from("trailers")
    .select("id, website_visible, rental_enabled, sale_enabled, deleted_at")
    .eq("id", trailerId)
    .maybeSingle()

  const offered =
    trailer &&
    trailer.deleted_at === null &&
    trailer.website_visible &&
    (channel === "rental" ? trailer.rental_enabled : trailer.sale_enabled)

  if (!offered) {
    throw new Error(
      `Quote request rejected: trailer ${trailerId} is not publicly offered for ${channel}.`
    )
  }
}

export async function submitQuoteRequest(
  input: QuoteRequestInput
): Promise<QuoteSubmissionResult> {
  const admin = createAdminClient()

  // Validate the referenced trailer before creating any lead or quote.
  if (input.quote_type === "rental") {
    await assertTrailerPubliclyOffered(input.trailer_id, "rental")
  } else if (input.quote_type === "sale") {
    await assertTrailerPubliclyOffered(input.trailer_id, "sale")
  }

  const locationId = await getDefaultLocationId()

  const contact: IntakeContact = {
    firstName: input.first_name,
    lastName: input.last_name,
    companyName: input.company_name || undefined,
    email: input.email,
    phone: input.phone || undefined,
  }

  const attribution: IntakeAttribution = {
    utmSource: input.utm_source || undefined,
    utmMedium: input.utm_medium || undefined,
    utmCampaign: input.utm_campaign || undefined,
    utmContent: input.utm_content || undefined,
    utmTerm: input.utm_term || undefined,
    landingPage: input.landing_page || undefined,
  }

  const customerId = await findMatchingCustomer(contact)
  const message = buildLeadMessage(input)

  const { leadId } = await createOrReuseLead({
    contact,
    leadType: LEAD_TYPE_BY_QUOTE[input.quote_type],
    message,
    attribution,
    customerId,
  })

  // Reuse an identical pending quote from the same lead in the last hour
  // rather than creating a duplicate on a double submit.
  const recentCutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { data: duplicate } = await admin
    .from("quotes")
    .select("id, quote_number")
    .eq("lead_id", leadId)
    .eq("quote_type", input.quote_type)
    .in("status", ["requested", "preparing"])
    .gte("created_at", recentCutoff)
    .limit(1)
    .maybeSingle()

  if (duplicate) {
    return { quoteId: duplicate.id, quoteNumber: duplicate.quote_number }
  }

  const trailerId =
    input.quote_type === "rental" || input.quote_type === "sale"
      ? input.trailer_id
      : null

  const totals = await computeTotals(input)

  const { data: quote, error } = await admin
    .from("quotes")
    .insert({
      customer_id: customerId,
      lead_id: leadId,
      location_id: locationId,
      quote_type: input.quote_type,
      trailer_id: trailerId,
      requested_start_date:
        input.quote_type === "rental" ? input.requested_start_date : null,
      requested_end_date:
        input.quote_type === "rental" ? input.requested_end_date : null,
      subtotal: totals.subtotal,
      fees_total: totals.feesTotal,
      deposit_amount: totals.depositAmount,
      total: totals.total,
      status: "requested",
      customer_message: message,
      metadata: buildMetadata(input),
    })
    .select("id, quote_number")
    .single()

  if (error || !quote) {
    throw new Error(`Quote creation failed: ${error?.message}`)
  }

  if (totals.items.length > 0) {
    const { error: itemsError } = await admin.from("quote_items").insert(
      totals.items.map((item, index) => ({
        quote_id: quote.id,
        item_type: item.itemType,
        trailer_id: item.trailerId ?? null,
        description: item.description,
        quantity: 1,
        unit_price: item.amount,
        total: item.amount,
        sort_order: index,
      }))
    )
    if (itemsError) {
      console.error("Quote item creation failed:", itemsError.message)
    }
  }

  await systemActivityLog({
    entityType: "quote",
    entityId: quote.id,
    activityType: "created",
    description: `Quote ${quote.quote_number} requested from the website.`,
  })

  return { quoteId: quote.id, quoteNumber: quote.quote_number }
}

interface QuoteLineDraft {
  itemType: string
  trailerId?: string
  description: string
  amount: number
}

/**
 * Server-computed totals. Client-submitted amounts are never used — rental
 * pricing comes from the pricing engine and sale pricing from the trailer
 * record.
 */
async function computeTotals(input: QuoteRequestInput): Promise<{
  subtotal: number
  feesTotal: number
  depositAmount: number
  total: number
  items: QuoteLineDraft[]
}> {
  const empty = {
    subtotal: 0,
    feesTotal: 0,
    depositAmount: 0,
    total: 0,
    items: [] as QuoteLineDraft[],
  }

  if (input.quote_type === "rental") {
    const priced = await estimateRental({
      trailerId: input.trailer_id,
      startDate: input.requested_start_date,
      endDate: input.requested_end_date,
    })
    if (!priced.ok) return empty

    const { estimate } = priced
    const items: QuoteLineDraft[] = [
      {
        itemType: "rental",
        trailerId: input.trailer_id,
        description: `Rental — ${estimate.rentalDays} day${estimate.rentalDays === 1 ? "" : "s"}${estimate.baseDescription ? ` (${estimate.baseDescription})` : ""}`,
        amount: estimate.subtotal,
      },
      ...estimate.fees.map((fee) => ({
        itemType: "fee",
        description: fee.name,
        amount: fee.amount,
      })),
    ]

    return {
      subtotal: estimate.subtotal,
      feesTotal: estimate.feesTotal,
      depositAmount: estimate.depositAmount,
      total: estimate.total,
      items,
    }
  }

  if (input.quote_type === "sale") {
    const admin = createAdminClient()
    const { data: trailer } = await admin
      .from("trailers")
      .select("id, name, sale_price")
      .eq("id", input.trailer_id)
      .maybeSingle()

    const price = Number(trailer?.sale_price ?? 0)
    if (!trailer || price <= 0) return empty

    return {
      subtotal: price,
      feesTotal: 0,
      depositAmount: 0,
      total: price,
      items: [
        {
          itemType: "sale",
          trailerId: trailer.id,
          description: `${trailer.name} — purchase`,
          amount: price,
        },
      ],
    }
  }

  // Custom builds and general inquiries are priced manually by staff.
  return empty
}

function buildLeadMessage(input: QuoteRequestInput): string {
  if (input.quote_type === "custom_build") {
    return [
      `Custom build inquiry — ${input.desired_size}, ${input.business_type}.`,
      input.required_equipment && `Equipment: ${input.required_equipment}`,
      input.electrical_requirements && `Electrical: ${input.electrical_requirements}`,
      input.plumbing_requirements && `Plumbing: ${input.plumbing_requirements}`,
      input.estimated_budget && `Budget: ${input.estimated_budget}`,
      input.target_completion && `Target completion: ${input.target_completion}`,
      input.notes,
    ]
      .filter(Boolean)
      .join("\n")
  }

  if (input.quote_type === "general") {
    return input.message
  }

  if (input.quote_type === "sale") {
    return [
      input.financing_interest ? "Interested in financing options." : null,
      input.notes,
    ]
      .filter(Boolean)
      .join("\n")
  }

  return [
    `Requested ${input.requested_start_date} to ${input.requested_end_date}.`,
    `Preference: ${input.delivery_preference === "delivery" ? "Delivery" : "Customer pickup"}.`,
    input.notes,
  ]
    .filter(Boolean)
    .join("\n")
}

function buildMetadata(input: QuoteRequestInput): Json {
  switch (input.quote_type) {
    case "rental":
      return { delivery_preference: input.delivery_preference }
    case "sale":
      return { financing_interest: input.financing_interest }
    case "custom_build":
      return {
        desired_size: input.desired_size,
        business_type: input.business_type,
        required_equipment: input.required_equipment || null,
        electrical_requirements: input.electrical_requirements || null,
        plumbing_requirements: input.plumbing_requirements || null,
        estimated_budget: input.estimated_budget || null,
        target_completion: input.target_completion || null,
      }
    default:
      return {}
  }
}
