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
import { customerSchema, type CustomerInput } from "@/lib/validation/customer"
import { customerDisplayName } from "@/lib/utils/format"

export interface CustomerFormState {
  error?: string
  fieldErrors?: Record<string, string>
  /** Likely existing customers, surfaced instead of silently creating a copy. */
  duplicates?: DuplicateMatch[]
  /** Echoed back so the confirm step can resubmit without retyping. */
  values?: Record<string, string>
}

function parseForm(formData: FormData) {
  return customerSchema.safeParse({
    customer_type: formData.get("customer_type") ?? "individual",
    first_name: formData.get("first_name") ?? "",
    last_name: formData.get("last_name") ?? "",
    company_name: formData.get("company_name") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    secondary_phone: formData.get("secondary_phone") ?? "",
    preferred_contact_method:
      (formData.get("preferred_contact_method") as string) || undefined,
    preferred_language: formData.get("preferred_language") ?? "",
    status: formData.get("status") ?? "lead",
    source: formData.get("source") ?? "",
    internal_notes: formData.get("internal_notes") ?? "",
  })
}

function toRow(data: CustomerInput) {
  return {
    customer_type: data.customer_type,
    first_name: data.first_name || null,
    last_name: data.last_name || null,
    company_name: data.company_name || null,
    email: data.email || null,
    phone: data.phone || null,
    secondary_phone: data.secondary_phone || null,
    preferred_contact_method: data.preferred_contact_method || null,
    preferred_language: data.preferred_language || null,
    status: data.status,
    source: data.source || null,
    internal_notes: data.internal_notes || null,
  }
}

export async function createCustomer(
  _prev: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const { user } = await assertPermission("customers.create")
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  // Warn about likely duplicates before writing. The confirm step resubmits
  // with this flag set, so a deliberate second submit is required to proceed.
  const acknowledged = formData.get("confirm_duplicate") === "1"
  if (!acknowledged) {
    const duplicates = await findDuplicateCustomers({
      email: parsed.data.email,
      phone: parsed.data.phone,
    })

    if (duplicates.length > 0) {
      return {
        duplicates,
        values: Object.fromEntries(
          [...formData.entries()]
            .filter(([, value]) => typeof value === "string")
            .map(([key, value]) => [key, String(value)])
        ),
      }
    }
  }

  const supabase = await createClient()
  const row = { ...toRow(parsed.data), created_by: user.id, updated_by: user.id }

  const { data: customer, error } = await supabase
    .from("customers")
    .insert(row)
    .select("id")
    .single()

  if (error || !customer) {
    console.error("Customer create failed:", error?.message)
    return { error: "We couldn't create this customer. Please try again." }
  }

  await auditLog({
    action: "customer.created",
    entityType: "customer",
    entityId: customer.id,
    newValues: { ...row, created_despite_duplicate_warning: acknowledged },
  })
  await activityLog({
    entityType: "customer",
    entityId: customer.id,
    activityType: "created",
    description: acknowledged
      ? `Customer ${customerDisplayName(parsed.data)} created after a duplicate warning was reviewed.`
      : `Customer ${customerDisplayName(parsed.data)} created.`,
  })

  revalidatePath("/admin/customers")
  redirect(`/admin/customers/${customer.id}`)
}

export async function updateCustomer(
  customerId: string,
  _prev: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const { user } = await assertPermission("customers.edit")
  const parsed = parseForm(formData)

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form." }
  }

  const supabase = await createClient()

  const { data: previous } = await supabase
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .maybeSingle()

  const row = { ...toRow(parsed.data), updated_by: user.id }

  const { error } = await supabase
    .from("customers")
    .update(row)
    .eq("id", customerId)

  if (error) {
    console.error("Customer update failed:", error.message)
    return { error: "We couldn't save your changes. Please try again." }
  }

  await auditLog({
    action: "customer.updated",
    entityType: "customer",
    entityId: customerId,
    previousValues: previous ?? null,
    newValues: row,
  })
  await activityLog({
    entityType: "customer",
    entityId: customerId,
    activityType: "updated",
    description: "Customer details updated.",
  })

  revalidatePath("/admin/customers")
  revalidatePath(`/admin/customers/${customerId}`)
  redirect(`/admin/customers/${customerId}`)
}
