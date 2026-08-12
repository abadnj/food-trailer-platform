"use server"

import { contactFormSchema } from "@/lib/validation/quote"
import { createOrReuseLead, findMatchingCustomer } from "@/lib/leads/intake"

export interface ContactActionState {
  error?: string
  success?: boolean
}

export async function submitContactForm(
  _prev: ContactActionState,
  formData: FormData
): Promise<ContactActionState> {
  const parsed = contactFormSchema.safeParse({
    name: formData.get("name"),
    company: formData.get("company") ?? "",
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    inquiry_type: formData.get("inquiry_type") ?? "general",
    message: formData.get("message"),
    website: formData.get("website") ?? "",
    utm_source: formData.get("utm_source") ?? "",
    utm_medium: formData.get("utm_medium") ?? "",
    utm_campaign: formData.get("utm_campaign") ?? "",
    utm_content: formData.get("utm_content") ?? "",
    utm_term: formData.get("utm_term") ?? "",
    landing_page: formData.get("landing_page") ?? "",
  })

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please check the form and try again.",
    }
  }

  const data = parsed.data
  const [firstName, ...rest] = data.name.split(/\s+/)
  const lastName = rest.join(" ")

  try {
    const contact = {
      firstName,
      lastName,
      companyName: data.company || undefined,
      email: data.email,
      phone: data.phone || undefined,
    }

    const customerId = await findMatchingCustomer(contact)
    await createOrReuseLead({
      contact,
      leadType: data.inquiry_type,
      message: data.message,
      customerId,
      attribution: {
        utmSource: data.utm_source || undefined,
        utmMedium: data.utm_medium || undefined,
        utmCampaign: data.utm_campaign || undefined,
        utmContent: data.utm_content || undefined,
        utmTerm: data.utm_term || undefined,
        landingPage: data.landing_page || undefined,
      },
    })

    return { success: true }
  } catch (err) {
    console.error("Contact form submission failed:", err)
    return {
      error: "We couldn't send your message. Please try again or call us.",
    }
  }
}
