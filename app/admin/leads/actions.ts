"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { activityLog, auditLog } from "@/lib/db/logging"
import {
  findDuplicateCustomers,
  type DuplicateMatch,
} from "@/lib/customers/duplicates"
import { leadSchema, type LeadInput } from "@/lib/validation/lead"
import { customerDisplayName, formatEnumLabel } from "@/lib/utils/format"

export interface LeadFormState {
  error?: string
  success?: string
  /** Existing customers this lead might already be, for the operator to judge. */
  matches?: DuplicateMatch[]
}

function parseForm(formData: FormData) {
  return leadSchema.safeParse({
    first_name: formData.get("first_name") ?? "",
    last_name: formData.get("last_name") ?? "",
    company_name: formData.get("company_name") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    lead_type: formData.get("lead_type") ?? "general",
    lead_source: formData.get("lead_source") ?? "website",
    status: formData.get("status") ?? "new",
    message: formData.get("message") ?? "",
    assigned_to: formData.get("assigned_to") ?? "",
  })
}

function toRow(data: LeadInput) {
  return {
    first_name: data.first_name || null,
    last_name: data.last_name || null,
    company_name: data.company_name || null,
    email: data.email || null,
    phone: data.phone || null,
    lead_type: data.lead_type,
    lead_source: data.lead_source,
    status: data.status,
    message: data.message || null,
    assigned_to: data.assigned_to || null,
  }
}

export async function createLead(
  _prev: LeadFormState,
  formData: FormData
): Promise<LeadFormState> {
  await assertPermission("leads.edit")
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const row = toRow(parsed.data)

  const { data: lead, error } = await supabase
    .from("leads")
    .insert(row)
    .select("id")
    .single()

  if (error || !lead) {
    console.error("Lead create failed:", error?.message)
    return { error: "We couldn't create this lead. Please try again." }
  }

  await auditLog({
    action: "lead.created",
    entityType: "lead",
    entityId: lead.id,
    newValues: row,
  })

  revalidatePath("/admin/leads")
  redirect(`/admin/leads/${lead.id}`)
}

export async function updateLead(
  leadId: string,
  _prev: LeadFormState,
  formData: FormData
): Promise<LeadFormState> {
  await assertPermission("leads.edit")
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .maybeSingle()

  const row = toRow(parsed.data)
  const { error } = await supabase.from("leads").update(row).eq("id", leadId)

  if (error) {
    console.error("Lead update failed:", error.message)
    return { error: "We couldn't save your changes. Please try again." }
  }

  await auditLog({
    action: "lead.updated",
    entityType: "lead",
    entityId: leadId,
    previousValues: previous ?? null,
    newValues: row,
  })

  if (previous && previous.status !== row.status) {
    await supabase.from("lead_activities").insert({
      lead_id: leadId,
      activity_type: "status_change",
      notes: `Status changed from ${formatEnumLabel(previous.status)} to ${formatEnumLabel(row.status)}.`,
    })
  }

  revalidatePath("/admin/leads")
  revalidatePath(`/admin/leads/${leadId}`)
  redirect(`/admin/leads/${leadId}`)
}

export async function addLeadActivity(
  leadId: string,
  _prev: LeadFormState,
  formData: FormData
): Promise<LeadFormState> {
  const { user } = await assertPermission("leads.edit")

  const activityType = String(formData.get("activity_type") ?? "note")
  const notes = String(formData.get("notes") ?? "").trim()

  if (!notes) {
    return { error: "Enter a note before saving." }
  }

  const supabase = await createClient()
  const { error } = await supabase.from("lead_activities").insert({
    lead_id: leadId,
    activity_type: activityType as never,
    notes,
    created_by: user.id,
  })

  if (error) {
    console.error("Lead activity failed:", error.message)
    return { error: "We couldn't save that note. Please try again." }
  }

  revalidatePath(`/admin/leads/${leadId}`)
  return { success: "Note added." }
}

/**
 * Converts a lead into a customer.
 *
 * Reuses an existing customer when the normalized email or phone matches,
 * otherwise creates one. Always links the lead and marks it converted.
 */
export async function convertLead(
  leadId: string,
  /**
   * How to resolve the conversion. Omitted on the first call so the action can
   * report any likely match and let the operator decide; supplied on the second
   * call once they've chosen.
   */
  choice?: { mode: "link"; customerId: string } | { mode: "create" }
): Promise<LeadFormState> {
  const { user } = await assertPermission("leads.edit")
  await assertPermission("customers.create")

  const supabase = await createClient()

  const { data: lead } = await supabase
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .maybeSingle()

  if (!lead) {
    return { error: "Lead not found." }
  }
  // Guards against a double-submit or a stale tab converting twice.
  if (lead.customer_id) {
    return { error: "This lead is already linked to a customer." }
  }
  if (lead.status === "converted") {
    return { error: "This lead has already been converted." }
  }

  let customerId: string | null = null
  let reused = false

  if (choice?.mode === "link") {
    // Confirm the chosen customer still exists before linking to it.
    const { data: target } = await supabase
      .from("customers")
      .select("id")
      .eq("id", choice.customerId)
      .is("deleted_at", null)
      .maybeSingle()

    if (!target) {
      return { error: "That customer no longer exists. Refresh and try again." }
    }
    customerId = target.id
    reused = true
  } else if (!choice) {
    // First pass: surface likely matches rather than silently linking.
    const matches = await findDuplicateCustomers({
      email: lead.email,
      phone: lead.phone,
    })

    if (matches.length > 0) {
      return { matches }
    }
  }

  if (!customerId) {
    reused = false
    const { data: created, error: createError } = await supabase
      .from("customers")
      .insert({
        customer_type: lead.company_name ? "business" : "individual",
        first_name: lead.first_name,
        last_name: lead.last_name,
        company_name: lead.company_name,
        email: lead.email,
        phone: lead.phone,
        status: "active",
        source: lead.lead_source,
        lead_source: lead.lead_source,
        created_by: user.id,
        updated_by: user.id,
      })
      .select("id")
      .single()

    if (createError || !created) {
      console.error("Lead conversion failed:", createError?.message)
      return { error: "We couldn't create a customer from this lead." }
    }
    customerId = created.id
  }

  // Claim the lead with a compare-and-set: the update only applies while
  // customer_id is still null, so two concurrent conversions can't both win.
  // Whichever request loses gets zero rows back and stops here.
  const { data: claimed, error: linkError } = await supabase
    .from("leads")
    .update({ customer_id: customerId, status: "converted" })
    .eq("id", leadId)
    .is("customer_id", null)
    .select("id")

  if (linkError) {
    console.error("Lead link failed:", linkError.message)
    return { error: "We couldn't link the lead. Please try again." }
  }

  if (!claimed || claimed.length === 0) {
    // Someone else converted this lead first. If this request had already
    // created a customer for it, remove that now-orphaned record rather than
    // leaving a duplicate behind.
    if (!reused && customerId) {
      await supabase.from("customers").delete().eq("id", customerId)
    }
    return {
      error:
        "This lead was converted by someone else a moment ago. Refresh to see the linked customer.",
    }
  }

  await supabase.from("lead_activities").insert({
    lead_id: leadId,
    activity_type: "status_change",
    notes: reused
      ? "Converted — linked to an existing customer."
      : "Converted — new customer created.",
    created_by: user.id,
  })

  await auditLog({
    action: "lead.converted",
    entityType: "lead",
    entityId: leadId,
    newValues: { customer_id: customerId, status: "converted", reused_existing: reused },
  })
  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "converted",
    description: `Lead converted to customer ${customerDisplayName(lead)}.`,
  })

  revalidatePath("/admin/leads")
  revalidatePath(`/admin/leads/${leadId}`)
  revalidatePath("/admin/customers")
  redirect(`/admin/customers/${customerId}`)
}
