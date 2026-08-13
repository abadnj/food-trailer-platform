"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export interface PortalActionState {
  error?: string
  success?: string
}

/**
 * Portal self-service writes.
 *
 * Every action here resolves the customer from the session and filters on that
 * id. The updates list only fields a customer owns — internal_notes, the Zoho and
 * Stripe identifiers, sync_status and status are simply absent from the update
 * objects, so no crafted payload can reach them.
 */
async function currentCustomer(): Promise<
  { userId: string; customerId: string } | null
> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const admin = createAdminClient()
  const { data } = await admin
    .from("customers")
    .select("id")
    .eq("auth_user_id", user.id)
    .is("deleted_at", null)
    .order("created_at")
    .limit(1)
    .maybeSingle()

  return data ? { userId: user.id, customerId: data.id } : null
}

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name.").max(100),
  lastName: z.string().trim().min(1, "Enter your last name.").max(100),
  companyName: z.string().trim().max(200).optional(),
  phone: z.string().trim().min(7, "Enter a contact phone number.").max(40),
  secondaryPhone: z.string().trim().max(40).optional(),
  preferredContactMethod: z.enum(["email", "phone", "sms"]).optional(),
})

export async function updatePortalProfile(
  _prev: PortalActionState,
  formData: FormData
): Promise<PortalActionState> {
  const identity = await currentCustomer()
  if (!identity) return { error: "Please sign in to update your details." }

  const parsed = profileSchema.safeParse({
    firstName: formData.get("first_name"),
    lastName: formData.get("last_name"),
    companyName: formData.get("company_name") ?? "",
    phone: formData.get("phone"),
    secondaryPhone: formData.get("secondary_phone") ?? "",
    preferredContactMethod:
      String(formData.get("preferred_contact_method") ?? "") || undefined,
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check your details." }
  }

  const admin = createAdminClient()

  // Email is deliberately not editable here: it is the identity the account
  // signs in with, and changing it needs the auth-side verification flow rather
  // than a silent update to the customer row.
  const { error } = await admin
    .from("customers")
    .update({
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      company_name: parsed.data.companyName || null,
      phone: parsed.data.phone,
      secondary_phone: parsed.data.secondaryPhone || null,
      preferred_contact_method: parsed.data.preferredContactMethod ?? null,
      updated_by: identity.userId,
    })
    .eq("id", identity.customerId)

  if (error) {
    console.error("Portal profile update failed:", error.message)
    return { error: "We couldn't save your details. Please try again." }
  }

  await admin
    .from("profiles")
    .update({
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      phone: parsed.data.phone,
    })
    .eq("id", identity.userId)

  revalidatePath("/portal/profile")
  revalidatePath("/portal")
  return { success: "Your details have been saved." }
}

const addressSchema = z.object({
  addressId: z.union([z.guid(), z.literal("")]).optional(),
  label: z.string().trim().max(80).optional(),
  addressType: z.enum(["billing", "delivery", "business", "home", "event", "other"]),
  addressLine1: z.string().trim().min(1, "Enter the street address.").max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(60).optional(),
  postalCode: z.string().trim().max(20).optional(),
  isPrimary: z.boolean().optional(),
})

export async function savePortalAddress(
  _prev: PortalActionState,
  formData: FormData
): Promise<PortalActionState> {
  const identity = await currentCustomer()
  if (!identity) return { error: "Please sign in to manage your addresses." }

  const parsed = addressSchema.safeParse({
    addressId: String(formData.get("address_id") ?? ""),
    label: formData.get("label") ?? "",
    addressType: formData.get("address_type") ?? "delivery",
    addressLine1: formData.get("address_line_1"),
    addressLine2: formData.get("address_line_2") ?? "",
    city: formData.get("city") ?? "",
    state: formData.get("state") ?? "",
    postalCode: formData.get("postal_code") ?? "",
    isPrimary: formData.get("is_primary") === "on",
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the address." }
  }

  const admin = createAdminClient()
  const row = {
    label: parsed.data.label || null,
    address_type: parsed.data.addressType,
    address_line_1: parsed.data.addressLine1,
    address_line_2: parsed.data.addressLine2 || null,
    city: parsed.data.city || null,
    state: parsed.data.state || null,
    postal_code: parsed.data.postalCode || null,
    is_primary: parsed.data.isPrimary ?? false,
  }

  if (parsed.data.isPrimary) {
    // Only one primary per customer, so clear the others first.
    await admin
      .from("customer_addresses")
      .update({ is_primary: false })
      .eq("customer_id", identity.customerId)
  }

  if (parsed.data.addressId) {
    // Scoped to this customer, so an id belonging to somebody else updates
    // nothing rather than being editable.
    const { error } = await admin
      .from("customer_addresses")
      .update(row)
      .eq("id", parsed.data.addressId)
      .eq("customer_id", identity.customerId)

    if (error) {
      console.error("Portal address update failed:", error.message)
      return { error: "We couldn't save that address. Please try again." }
    }
  } else {
    const { error } = await admin
      .from("customer_addresses")
      .insert({ ...row, customer_id: identity.customerId })

    if (error) {
      console.error("Portal address insert failed:", error.message)
      return { error: "We couldn't add that address. Please try again." }
    }
  }

  revalidatePath("/portal/addresses")
  return { success: "Address saved." }
}

export async function deletePortalAddress(
  addressId: string
): Promise<PortalActionState> {
  const identity = await currentCustomer()
  if (!identity) return { error: "Please sign in to manage your addresses." }

  const admin = createAdminClient()
  const { error } = await admin
    .from("customer_addresses")
    .delete()
    .eq("id", addressId)
    .eq("customer_id", identity.customerId)

  if (error) {
    console.error("Portal address delete failed:", error.message)
    return { error: "We couldn't remove that address." }
  }

  revalidatePath("/portal/addresses")
  return { success: "Address removed." }
}
