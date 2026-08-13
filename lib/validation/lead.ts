import { z } from "zod"

export const leadTypeEnum = z.enum([
  "rental",
  "trailer_sale",
  "custom_build",
  "general",
])
export const leadStatusEnum = z.enum([
  "new",
  "contacted",
  "qualified",
  "unqualified",
  "converted",
  "lost",
])
export const leadSourceEnum = z.enum([
  "website",
  "facebook",
  "instagram",
  "phone",
  "sms",
  "referral",
  "organic",
  "paid_search",
  "direct",
  "walk_in",
  "other",
])

export const leadSchema = z
  .object({
    first_name: z.string().trim().max(100).optional().or(z.literal("")),
    last_name: z.string().trim().max(100).optional().or(z.literal("")),
    company_name: z.string().trim().max(200).optional().or(z.literal("")),
    email: z.email("Enter a valid email address.").optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    lead_type: leadTypeEnum.default("general"),
    lead_source: leadSourceEnum.default("website"),
    status: leadStatusEnum.default("new"),
    message: z.string().max(5000).optional().or(z.literal("")),
    assigned_to: z.guid().optional().or(z.literal("")),
  })
  .refine(
    (data) => Boolean(data.first_name || data.last_name || data.email || data.phone),
    {
      message: "Provide at least a name, email or phone.",
      path: ["first_name"],
    }
  )

export const leadActivityTypeEnum = z.enum([
  "call",
  "sms",
  "email",
  "note",
  "follow_up",
  "status_change",
])

export const leadActivitySchema = z.object({
  activity_type: leadActivityTypeEnum,
  notes: z.string().trim().min(1, "Enter a note.").max(5000),
})

export type LeadInput = z.infer<typeof leadSchema>
