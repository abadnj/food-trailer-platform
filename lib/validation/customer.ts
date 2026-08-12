import { z } from "zod"

export const customerTypeEnum = z.enum(["individual", "business"])
export const customerStatusEnum = z.enum([
  "lead",
  "active",
  "inactive",
  "blocked",
  "archived",
])

export const customerSchema = z
  .object({
    customer_type: customerTypeEnum.default("individual"),
    first_name: z.string().trim().max(100).optional().or(z.literal("")),
    last_name: z.string().trim().max(100).optional().or(z.literal("")),
    company_name: z.string().trim().max(200).optional().or(z.literal("")),
    email: z.email("Enter a valid email address.").optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    secondary_phone: z.string().trim().max(30).optional().or(z.literal("")),
    preferred_contact_method: z.enum(["email", "phone", "sms"]).optional(),
    preferred_language: z.string().trim().max(10).optional().or(z.literal("")),
    status: customerStatusEnum.default("lead"),
    source: z.string().trim().max(100).optional().or(z.literal("")),
    internal_notes: z.string().max(5000).optional().or(z.literal("")),
  })
  .refine(
    (data) =>
      Boolean(
        data.first_name || data.last_name || data.company_name || data.email
      ),
    {
      message: "Provide at least a name, company or email.",
      path: ["first_name"],
    }
  )

export const customerAddressSchema = z.object({
  address_type: z
    .enum(["billing", "delivery", "business", "home", "event", "other"])
    .default("other"),
  label: z.string().trim().max(100).optional().or(z.literal("")),
  address_line_1: z.string().trim().min(1, "Address is required.").max(200),
  address_line_2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(50).optional().or(z.literal("")),
  postal_code: z.string().trim().max(20).optional().or(z.literal("")),
  country: z.string().trim().max(2).default("US"),
  is_primary: z.boolean().default(false),
})

export type CustomerInput = z.infer<typeof customerSchema>
