import "server-only"

import { createAdminClient } from "@/lib/supabase/admin"
import { normalizeEmail, normalizePhone } from "@/lib/utils/normalize"
import type { Database } from "@/types/database"

type LeadType = Database["public"]["Enums"]["lead_type"]
type LeadSource = Database["public"]["Enums"]["lead_source"]

export interface IntakeContact {
  firstName: string
  lastName: string
  companyName?: string
  email: string
  phone?: string
}

export interface IntakeAttribution {
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  utmContent?: string
  utmTerm?: string
  landingPage?: string
}

function sourceFromUtm(utmSource?: string): LeadSource {
  const source = (utmSource ?? "").toLowerCase()
  if (source.includes("facebook") || source.includes("fb")) return "facebook"
  if (source.includes("instagram") || source.includes("ig")) return "instagram"
  if (source.includes("google") || source.includes("bing")) return "paid_search"
  return "website"
}

/**
 * Finds an existing customer by normalized email or phone.
 * Used to link public submissions to known customers.
 */
export async function findMatchingCustomer(contact: IntakeContact) {
  const admin = createAdminClient()
  const email = normalizeEmail(contact.email)
  const phone = normalizePhone(contact.phone)

  if (email) {
    const { data } = await admin
      .from("customers")
      .select("id")
      .eq("normalized_email", email)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle()
    if (data) return data.id
  }

  if (phone) {
    const { data } = await admin
      .from("customers")
      .select("id")
      .eq("normalized_phone", phone)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle()
    if (data) return data.id
  }

  return null
}

/**
 * Creates a lead for a public submission, reusing a recent open lead with the
 * same email and type when present (duplicate-submission protection).
 */
export async function createOrReuseLead(input: {
  contact: IntakeContact
  leadType: LeadType
  message?: string
  attribution?: IntakeAttribution
  customerId?: string | null
}): Promise<{ leadId: string; reused: boolean }> {
  const admin = createAdminClient()
  const email = normalizeEmail(input.contact.email)

  // Reuse an identical open lead submitted in the last 24h.
  if (email) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const { data: existing } = await admin
      .from("leads")
      .select("id")
      .eq("normalized_email", email)
      .eq("lead_type", input.leadType)
      .in("status", ["new", "contacted"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (existing) {
      return { leadId: existing.id, reused: true }
    }
  }

  const { data: lead, error } = await admin
    .from("leads")
    .insert({
      first_name: input.contact.firstName,
      last_name: input.contact.lastName,
      company_name: input.contact.companyName || null,
      email: input.contact.email,
      phone: input.contact.phone || null,
      lead_type: input.leadType,
      lead_source: sourceFromUtm(input.attribution?.utmSource),
      campaign: input.attribution?.utmCampaign || null,
      medium: input.attribution?.utmMedium || null,
      content: input.attribution?.utmContent || null,
      term: input.attribution?.utmTerm || null,
      landing_page: input.attribution?.landingPage || null,
      message: input.message || null,
      status: "new",
      customer_id: input.customerId ?? null,
    })
    .select("id")
    .single()

  if (error || !lead) {
    throw new Error(`Lead creation failed: ${error?.message}`)
  }

  return { leadId: lead.id, reused: false }
}

/** Default location for public submissions (first active location). */
export async function getDefaultLocationId(): Promise<string> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from("locations")
    .select("id")
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .single()

  if (error || !data) {
    throw new Error("No active location configured.")
  }
  return data.id
}
