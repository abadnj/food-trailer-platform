"use server"

import { quoteRequestSchema } from "@/lib/validation/quote"
import { submitQuoteRequest } from "@/lib/quotes/submit"

export interface QuoteActionState {
  error?: string
  quoteNumber?: string
}

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

/** Shared handler for every public quote form (rental, sale, custom, general). */
export async function submitQuote(
  _prev: QuoteActionState,
  formData: FormData
): Promise<QuoteActionState> {
  const quoteType = formValue(formData, "quote_type")

  const common = {
    first_name: formValue(formData, "first_name"),
    last_name: formValue(formData, "last_name"),
    company_name: formValue(formData, "company_name"),
    email: formValue(formData, "email"),
    phone: formValue(formData, "phone"),
    notes: formValue(formData, "notes"),
    website: formValue(formData, "website"),
    utm_source: formValue(formData, "utm_source"),
    utm_medium: formValue(formData, "utm_medium"),
    utm_campaign: formValue(formData, "utm_campaign"),
    utm_content: formValue(formData, "utm_content"),
    utm_term: formValue(formData, "utm_term"),
    landing_page: formValue(formData, "landing_page"),
  }

  let candidate: unknown

  switch (quoteType) {
    case "rental":
      candidate = {
        ...common,
        quote_type: "rental",
        trailer_id: formValue(formData, "trailer_id"),
        requested_start_date: formValue(formData, "requested_start_date"),
        requested_end_date: formValue(formData, "requested_end_date"),
        delivery_preference: formValue(formData, "delivery_preference") || "pickup",
      }
      break
    case "sale":
      candidate = {
        ...common,
        quote_type: "sale",
        trailer_id: formValue(formData, "trailer_id"),
        financing_interest: formData.get("financing_interest") === "on",
      }
      break
    case "custom_build":
      candidate = {
        ...common,
        quote_type: "custom_build",
        desired_size: formValue(formData, "desired_size"),
        business_type: formValue(formData, "business_type"),
        required_equipment: formValue(formData, "required_equipment"),
        electrical_requirements: formValue(formData, "electrical_requirements"),
        plumbing_requirements: formValue(formData, "plumbing_requirements"),
        estimated_budget: formValue(formData, "estimated_budget"),
        target_completion: formValue(formData, "target_completion"),
      }
      break
    default:
      candidate = {
        ...common,
        quote_type: "general",
        message: formValue(formData, "message"),
      }
  }

  const parsed = quoteRequestSchema.safeParse(candidate)

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ??
        "Please check the form and try again.",
    }
  }

  try {
    const result = await submitQuoteRequest(parsed.data)
    return { quoteNumber: result.quoteNumber }
  } catch (err) {
    console.error("Quote request failed:", err)
    return {
      error:
        "We couldn't submit your quote request. Please try again or give us a call.",
    }
  }
}
