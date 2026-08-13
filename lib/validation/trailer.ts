import { z } from "zod"

export const trailerStatusEnum = z.enum([
  "available",
  "hold",
  "reserved",
  "rented",
  "maintenance",
  "inspection",
  "cleaning",
  "transport",
  "for_sale",
  "sold",
  "inactive",
  "retired",
])

export const photoTypeEnum = z.enum([
  "exterior",
  "interior",
  "equipment",
  "detail",
  "floor_plan",
  "other",
])

const optionalNumber = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number().nonnegative().optional()
)

const optionalPositiveInt = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number().int().positive().optional()
)

export const trailerSchema = z.object({
  location_id: z.guid("Select a location."),
  trailer_category_id: z.guid().optional().or(z.literal("")),
  unit_number: z.string().trim().min(1, "Unit number is required.").max(50),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required.")
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  name: z.string().trim().min(1, "Name is required.").max(200),
  short_description: z.string().trim().max(300).optional().or(z.literal("")),
  description: z.string().max(10000).optional().or(z.literal("")),
  vin: z.string().trim().max(30).optional().or(z.literal("")),
  serial_number: z.string().trim().max(50).optional().or(z.literal("")),
  manufacturer: z.string().trim().max(100).optional().or(z.literal("")),
  model: z.string().trim().max(100).optional().or(z.literal("")),
  model_year: optionalPositiveInt,
  length: optionalNumber,
  width: optionalNumber,
  height: optionalNumber,
  empty_weight: optionalNumber,
  gvwr: optionalNumber,
  axle_count: optionalPositiveInt,
  electrical_service: z.string().trim().max(100).optional().or(z.literal("")),
  electrical_requirements: z.string().trim().max(500).optional().or(z.literal("")),
  generator_required: z.boolean().default(false),
  water_capacity: optionalNumber,
  wastewater_capacity: optionalNumber,
  propane_configuration: z.string().trim().max(100).optional().or(z.literal("")),
  hitch_type: z.string().trim().max(100).optional().or(z.literal("")),
  status: trailerStatusEnum.default("available"),
  rental_enabled: z.boolean().default(false),
  sale_enabled: z.boolean().default(false),
  featured: z.boolean().default(false),
  website_visible: z.boolean().default(false),
  daily_rate: optionalNumber,
  weekly_rate: optionalNumber,
  monthly_rate: optionalNumber,
  security_deposit: optionalNumber,
  cleaning_fee: optionalNumber,
  mileage_rate: optionalNumber,
  minimum_rental_days: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? 1 : Number(v)),
    z.number().int().min(1).default(1)
  ),
  sale_price: optionalNumber,
})

export const availabilityBlockSchema = z
  .object({
    trailer_id: z.guid(),
    start_at: z.coerce.date(),
    end_at: z.coerce.date(),
    block_type: z.enum([
      "reservation",
      "confirmed_rental",
      "maintenance",
      "inspection",
      "cleaning",
      "transportation",
      "internal_hold",
      "owner_hold",
      "unavailable",
    ]),
    reason: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine((data) => data.end_at > data.start_at, {
    message: "End must be after start.",
    path: ["end_at"],
  })

export type TrailerInput = z.infer<typeof trailerSchema>
export type AvailabilityBlockInput = z.infer<typeof availabilityBlockSchema>
