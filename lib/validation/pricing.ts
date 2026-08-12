import { z } from "zod"

export const pricingRuleSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required.").max(200),
    rule_type: z.enum([
      "seasonal",
      "weekend",
      "holiday",
      "promotion",
      "long_term_discount",
      "custom",
    ]),
    trailer_id: z.guid().optional().or(z.literal("")),
    trailer_category_id: z.guid().optional().or(z.literal("")),
    location_id: z.guid().optional().or(z.literal("")),
    start_date: z.iso.date().optional().or(z.literal("")),
    end_date: z.iso.date().optional().or(z.literal("")),
    minimum_days: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().int().min(1).optional()
    ),
    maximum_days: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().int().min(1).optional()
    ),
    adjustment_type: z.enum(["fixed_amount", "percentage", "rate_override"]),
    adjustment_value: z.coerce.number(),
    priority: z.coerce.number().int().default(100),
    stackable: z.boolean().default(false),
    is_active: z.boolean().default(true),
  })
  .refine(
    (data) =>
      !data.start_date || !data.end_date || data.end_date >= data.start_date,
    { message: "End date must be on or after start date.", path: ["end_date"] }
  )

export const feeTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Code is required.")
    .max(50)
    .regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers and underscores."),
  name: z.string().trim().min(1, "Name is required.").max(200),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  calculation_type: z.enum(["flat", "per_day", "per_mile", "percentage"]).default("flat"),
  default_amount: z.coerce.number().min(0),
  is_taxable: z.boolean().default(false),
  is_active: z.boolean().default(true),
})

export const mileageRateSchema = z.object({
  location_id: z.guid().optional().or(z.literal("")),
  trailer_category_id: z.guid().optional().or(z.literal("")),
  rate_per_mile: z.coerce.number().min(0),
  minimum_charge: z.coerce.number().min(0).default(0),
  effective_from: z.iso.date(),
  effective_to: z.iso.date().optional().or(z.literal("")),
  is_active: z.boolean().default(true),
})

export const deliveryZoneSchema = z
  .object({
    location_id: z.guid("Select a location."),
    name: z.string().trim().min(1, "Name is required.").max(200),
    radius_from: z.coerce.number().min(0).default(0),
    radius_to: z.coerce.number().positive(),
    flat_fee: z.coerce.number().min(0).default(0),
    per_mile_fee: z.coerce.number().min(0).default(0),
    minimum_fee: z.coerce.number().min(0).default(0),
    is_active: z.boolean().default(true),
  })
  .refine((data) => data.radius_to > data.radius_from, {
    message: "Outer radius must be greater than inner radius.",
    path: ["radius_to"],
  })

export const settingValueSchema = z.object({
  key: z.string().trim().min(1).max(200),
  value: z.string().max(10000),
})

export type PricingRuleInput = z.infer<typeof pricingRuleSchema>
export type FeeTypeInput = z.infer<typeof feeTypeSchema>
