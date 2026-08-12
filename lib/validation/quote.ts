import { z } from "zod"

export const quoteTypeEnum = z.enum(["rental", "sale", "custom_build", "general"])
export const quoteStatusEnum = z.enum([
  "draft",
  "requested",
  "preparing",
  "sent",
  "viewed",
  "accepted",
  "rejected",
  "expired",
  "converted",
])

const contactFields = {
  first_name: z.string().trim().min(1, "Enter your first name.").max(100),
  last_name: z.string().trim().min(1, "Enter your last name.").max(100),
  company_name: z.string().trim().max(200).optional().or(z.literal("")),
  email: z.email("Enter a valid email address."),
  phone: z.string().trim().min(7, "Enter a valid phone number.").max(30),
  notes: z.string().max(5000).optional().or(z.literal("")),
  // Honeypot: real users never fill this.
  website: z.string().max(0, "Invalid submission.").optional().or(z.literal("")),
}

const utmFields = {
  utm_source: z.string().trim().max(200).optional().or(z.literal("")),
  utm_medium: z.string().trim().max(200).optional().or(z.literal("")),
  utm_campaign: z.string().trim().max(200).optional().or(z.literal("")),
  utm_content: z.string().trim().max(200).optional().or(z.literal("")),
  utm_term: z.string().trim().max(200).optional().or(z.literal("")),
  landing_page: z.string().trim().max(500).optional().or(z.literal("")),
}

export const rentalQuoteRequestSchema = z
  .object({
    quote_type: z.literal("rental"),
    trailer_id: z.guid("Select a trailer."),
    requested_start_date: z.iso.date("Select a start date."),
    requested_end_date: z.iso.date("Select an end date."),
    delivery_preference: z.enum(["pickup", "delivery"]).default("pickup"),
    ...contactFields,
    ...utmFields,
  })
  .refine(
    (data) => new Date(data.requested_end_date) >= new Date(data.requested_start_date),
    { message: "End date must be on or after the start date.", path: ["requested_end_date"] }
  )
  .refine((data) => new Date(data.requested_start_date) >= new Date(new Date().toDateString()), {
    message: "Start date cannot be in the past.",
    path: ["requested_start_date"],
  })

export const saleQuoteRequestSchema = z.object({
  quote_type: z.literal("sale"),
  trailer_id: z.guid("Select a trailer."),
  financing_interest: z.boolean().default(false),
  ...contactFields,
  ...utmFields,
})

export const customBuildQuoteRequestSchema = z.object({
  quote_type: z.literal("custom_build"),
  desired_size: z.string().trim().min(1, "Tell us the trailer size you need.").max(100),
  business_type: z.string().trim().min(1, "Tell us about your business.").max(200),
  required_equipment: z.string().trim().max(2000).optional().or(z.literal("")),
  electrical_requirements: z.string().trim().max(500).optional().or(z.literal("")),
  plumbing_requirements: z.string().trim().max(500).optional().or(z.literal("")),
  estimated_budget: z.string().trim().max(100).optional().or(z.literal("")),
  target_completion: z.string().trim().max(100).optional().or(z.literal("")),
  ...contactFields,
  ...utmFields,
})

export const generalQuoteRequestSchema = z.object({
  quote_type: z.literal("general"),
  message: z.string().trim().min(1, "Tell us what you need.").max(5000),
  ...contactFields,
  ...utmFields,
})

export const quoteRequestSchema = z.discriminatedUnion("quote_type", [
  rentalQuoteRequestSchema,
  saleQuoteRequestSchema,
  customBuildQuoteRequestSchema,
  generalQuoteRequestSchema,
])

export const contactFormSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(200),
  company: z.string().trim().max(200).optional().or(z.literal("")),
  email: z.email("Enter a valid email address."),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  inquiry_type: z.enum(["rental", "trailer_sale", "custom_build", "general"]).default("general"),
  message: z.string().trim().min(1, "Enter a message.").max(5000),
  website: z.string().max(0, "Invalid submission.").optional().or(z.literal("")),
  ...utmFields,
})

export type QuoteRequestInput = z.infer<typeof quoteRequestSchema>
export type ContactFormInput = z.infer<typeof contactFormSchema>
