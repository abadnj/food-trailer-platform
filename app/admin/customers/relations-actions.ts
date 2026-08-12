"use server"

import { revalidatePath } from "next/cache"

import { assertPermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { activityLog, auditLog } from "@/lib/db/logging"
import { customerAddressSchema } from "@/lib/validation/customer"

export interface CustomerRelatedState {
  error?: string
  success?: string
}

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------
function parseAddress(formData: FormData) {
  return customerAddressSchema.safeParse({
    address_type: formData.get("address_type") ?? "other",
    label: formData.get("label") ?? "",
    address_line_1: formData.get("address_line_1") ?? "",
    address_line_2: formData.get("address_line_2") ?? "",
    city: formData.get("city") ?? "",
    state: formData.get("state") ?? "",
    postal_code: formData.get("postal_code") ?? "",
    country: formData.get("country") || "US",
    is_primary: formData.get("is_primary") === "on",
  })
}

/** Only one address per customer may hold the primary flag. */
async function clearOtherPrimaryAddresses(customerId: string, keepId?: string) {
  const supabase = await createClient()
  let query = supabase
    .from("customer_addresses")
    .update({ is_primary: false })
    .eq("customer_id", customerId)
  if (keepId) query = query.neq("id", keepId)
  await query
}

export async function addCustomerAddress(
  customerId: string,
  _prev: CustomerRelatedState,
  formData: FormData
): Promise<CustomerRelatedState> {
  await assertPermission("customers.edit")
  const parsed = parseAddress(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the address." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const { error } = await supabase.from("customer_addresses").insert({
    customer_id: customerId,
    address_type: data.address_type,
    label: data.label || null,
    address_line_1: data.address_line_1,
    address_line_2: data.address_line_2 || null,
    city: data.city || null,
    state: data.state || null,
    postal_code: data.postal_code || null,
    country: data.country || "US",
    is_primary: data.is_primary,
  })

  if (error) {
    console.error("Address create failed:", error.message)
    return { error: "We couldn't save that address. Please try again." }
  }

  if (data.is_primary) await clearOtherPrimaryAddresses(customerId)

  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "address_added",
    description: `Address added: ${data.address_line_1}.`,
  })

  revalidatePath(`/admin/customers/${customerId}`)
  return { success: "Address added." }
}

export async function updateCustomerAddress(
  customerId: string,
  addressId: string,
  _prev: CustomerRelatedState,
  formData: FormData
): Promise<CustomerRelatedState> {
  await assertPermission("customers.edit")
  const parsed = parseAddress(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the address." }
  }

  const data = parsed.data
  const supabase = await createClient()

  const { error } = await supabase
    .from("customer_addresses")
    .update({
      address_type: data.address_type,
      label: data.label || null,
      address_line_1: data.address_line_1,
      address_line_2: data.address_line_2 || null,
      city: data.city || null,
      state: data.state || null,
      postal_code: data.postal_code || null,
      country: data.country || "US",
      is_primary: data.is_primary,
    })
    .eq("id", addressId)
    .eq("customer_id", customerId)

  if (error) {
    console.error("Address update failed:", error.message)
    return { error: "We couldn't save your changes. Please try again." }
  }

  if (data.is_primary) await clearOtherPrimaryAddresses(customerId, addressId)

  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "address_updated",
    description: `Address updated: ${data.address_line_1}.`,
  })

  revalidatePath(`/admin/customers/${customerId}`)
  return { success: "Address updated." }
}

export async function setPrimaryCustomerAddress(
  customerId: string,
  addressId: string
) {
  await assertPermission("customers.edit")

  const supabase = await createClient()
  await clearOtherPrimaryAddresses(customerId, addressId)
  await supabase
    .from("customer_addresses")
    .update({ is_primary: true })
    .eq("id", addressId)
    .eq("customer_id", customerId)

  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "address_updated",
    description: "Primary address changed.",
  })

  revalidatePath(`/admin/customers/${customerId}`)
}

export async function removeCustomerAddress(
  customerId: string,
  addressId: string
) {
  await assertPermission("customers.edit")

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("customer_addresses")
    .select("*")
    .eq("id", addressId)
    .maybeSingle()

  const { error } = await supabase
    .from("customer_addresses")
    .delete()
    .eq("id", addressId)
    .eq("customer_id", customerId)

  if (error) {
    console.error("Address remove failed:", error.message)
    return
  }

  await auditLog({
    action: "customer.address_removed",
    entityType: "customer",
    entityId: customerId,
    previousValues: previous ?? null,
  })
  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "address_removed",
    description: `Address removed: ${previous?.address_line_1 ?? "address"}.`,
  })

  revalidatePath(`/admin/customers/${customerId}`)
}

// ---------------------------------------------------------------------------
// Contacts (business customers with more than one person to reach)
// ---------------------------------------------------------------------------
async function clearOtherPrimaryContacts(customerId: string, keepId?: string) {
  const supabase = await createClient()
  let query = supabase
    .from("customer_contacts")
    .update({ is_primary: false })
    .eq("customer_id", customerId)
  if (keepId) query = query.neq("id", keepId)
  await query
}

function contactFields(formData: FormData) {
  const firstName = String(formData.get("first_name") ?? "").trim()
  if (!firstName) return null

  return {
    first_name: firstName,
    last_name: String(formData.get("last_name") ?? "").trim() || null,
    title: String(formData.get("title") ?? "").trim() || null,
    email: String(formData.get("email") ?? "").trim() || null,
    phone: String(formData.get("phone") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
    is_primary: formData.get("is_primary") === "on",
  }
}

export async function addCustomerContact(
  customerId: string,
  _prev: CustomerRelatedState,
  formData: FormData
): Promise<CustomerRelatedState> {
  await assertPermission("customers.edit")

  const fields = contactFields(formData)
  if (!fields) return { error: "A first name is required." }

  const supabase = await createClient()
  const { error } = await supabase
    .from("customer_contacts")
    .insert({ customer_id: customerId, ...fields })

  if (error) {
    console.error("Contact create failed:", error.message)
    return { error: "We couldn't save that contact. Please try again." }
  }

  if (fields.is_primary) await clearOtherPrimaryContacts(customerId)

  const name = [fields.first_name, fields.last_name].filter(Boolean).join(" ")
  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "contact_added",
    description: `Contact added: ${name}.`,
  })

  revalidatePath(`/admin/customers/${customerId}`)
  return { success: "Contact added." }
}

export async function updateCustomerContact(
  customerId: string,
  contactId: string,
  _prev: CustomerRelatedState,
  formData: FormData
): Promise<CustomerRelatedState> {
  await assertPermission("customers.edit")

  const fields = contactFields(formData)
  if (!fields) return { error: "A first name is required." }

  const supabase = await createClient()
  const { error } = await supabase
    .from("customer_contacts")
    .update(fields)
    .eq("id", contactId)
    .eq("customer_id", customerId)

  if (error) {
    console.error("Contact update failed:", error.message)
    return { error: "We couldn't save your changes. Please try again." }
  }

  if (fields.is_primary) await clearOtherPrimaryContacts(customerId, contactId)

  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "contact_updated",
    description: `Contact updated: ${fields.first_name}.`,
  })

  revalidatePath(`/admin/customers/${customerId}`)
  return { success: "Contact updated." }
}

export async function removeCustomerContact(
  customerId: string,
  contactId: string
) {
  await assertPermission("customers.edit")

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("customer_contacts")
    .select("*")
    .eq("id", contactId)
    .maybeSingle()

  const { error } = await supabase
    .from("customer_contacts")
    .delete()
    .eq("id", contactId)
    .eq("customer_id", customerId)

  if (error) {
    console.error("Contact remove failed:", error.message)
    return
  }

  await auditLog({
    action: "customer.contact_removed",
    entityType: "customer",
    entityId: customerId,
    previousValues: previous ?? null,
  })
  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "contact_removed",
    description: `Contact removed: ${previous?.first_name ?? "contact"}.`,
  })

  revalidatePath(`/admin/customers/${customerId}`)
}

// ---------------------------------------------------------------------------
// Archive — core records are soft-archived, never hard-deleted
// ---------------------------------------------------------------------------
export async function archiveCustomer(customerId: string) {
  const { user } = await assertPermission("customers.edit")

  const supabase = await createClient()
  const { data: previous } = await supabase
    .from("customers")
    .select("status")
    .eq("id", customerId)
    .maybeSingle()

  const { error } = await supabase
    .from("customers")
    .update({ status: "archived", updated_by: user.id })
    .eq("id", customerId)

  if (error) {
    console.error("Customer archive failed:", error.message)
    return
  }

  await auditLog({
    action: "customer.archived",
    entityType: "customer",
    entityId: customerId,
    previousValues: previous ?? null,
    newValues: { status: "archived" },
  })
  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "archived",
    description: "Customer archived.",
  })

  revalidatePath("/admin/customers")
  revalidatePath(`/admin/customers/${customerId}`)
}
