import { describe, expect, it } from "vitest"

import { contactFormSchema, quoteRequestSchema } from "@/lib/validation/quote"
import { customerSchema } from "@/lib/validation/customer"
import { leadSchema } from "@/lib/validation/lead"
import { trailerSchema } from "@/lib/validation/trailer"

const TRAILER_ID = "a0000000-0000-0000-0000-000000000001"

function futureDate(daysFromNow: number): string {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

const contact = {
  first_name: "Maria",
  last_name: "Gonzalez",
  email: "maria@example.com",
  phone: "7135550100",
}

describe("quoteRequestSchema — rental", () => {
  const validRental = {
    quote_type: "rental" as const,
    trailer_id: TRAILER_ID,
    requested_start_date: futureDate(7),
    requested_end_date: futureDate(10),
    delivery_preference: "pickup" as const,
    ...contact,
  }

  it("accepts a well-formed rental request", () => {
    expect(quoteRequestSchema.safeParse(validRental).success).toBe(true)
  })

  it("rejects an end date before the start date", () => {
    const result = quoteRequestSchema.safeParse({
      ...validRental,
      requested_start_date: futureDate(10),
      requested_end_date: futureDate(7),
    })
    expect(result.success).toBe(false)
  })

  it("rejects a start date in the past", () => {
    const result = quoteRequestSchema.safeParse({
      ...validRental,
      requested_start_date: futureDate(-5),
      requested_end_date: futureDate(-1),
    })
    expect(result.success).toBe(false)
  })

  it("accepts a same-day start and end", () => {
    const day = futureDate(7)
    const result = quoteRequestSchema.safeParse({
      ...validRental,
      requested_start_date: day,
      requested_end_date: day,
    })
    expect(result.success).toBe(true)
  })

  it("rejects an invalid email", () => {
    const result = quoteRequestSchema.safeParse({
      ...validRental,
      email: "not-an-email",
    })
    expect(result.success).toBe(false)
  })

  it("rejects a missing trailer", () => {
    const result = quoteRequestSchema.safeParse({
      ...validRental,
      trailer_id: "",
    })
    expect(result.success).toBe(false)
  })

  it("rejects a submission with the honeypot filled", () => {
    const result = quoteRequestSchema.safeParse({
      ...validRental,
      website: "http://spam.example.com",
    })
    expect(result.success).toBe(false)
  })
})

describe("quoteRequestSchema — other types", () => {
  it("accepts a sale request", () => {
    const result = quoteRequestSchema.safeParse({
      quote_type: "sale",
      trailer_id: TRAILER_ID,
      financing_interest: true,
      ...contact,
    })
    expect(result.success).toBe(true)
  })

  it("requires size and business type on a custom build", () => {
    expect(
      quoteRequestSchema.safeParse({
        quote_type: "custom_build",
        desired_size: "20 ft",
        business_type: "BBQ",
        ...contact,
      }).success
    ).toBe(true)

    expect(
      quoteRequestSchema.safeParse({
        quote_type: "custom_build",
        desired_size: "",
        business_type: "BBQ",
        ...contact,
      }).success
    ).toBe(false)
  })

  it("requires a message on a general inquiry", () => {
    expect(
      quoteRequestSchema.safeParse({
        quote_type: "general",
        message: "Do you rent generators separately?",
        ...contact,
      }).success
    ).toBe(true)

    expect(
      quoteRequestSchema.safeParse({
        quote_type: "general",
        message: "",
        ...contact,
      }).success
    ).toBe(false)
  })
})

describe("contactFormSchema", () => {
  it("accepts a valid submission", () => {
    const result = contactFormSchema.safeParse({
      name: "Carlos Mendez",
      email: "carlos@example.com",
      inquiry_type: "rental",
      message: "Need a trailer for a festival.",
    })
    expect(result.success).toBe(true)
  })

  it("rejects an empty message", () => {
    const result = contactFormSchema.safeParse({
      name: "Carlos Mendez",
      email: "carlos@example.com",
      message: "",
    })
    expect(result.success).toBe(false)
  })

  it("defaults inquiry type to general", () => {
    const result = contactFormSchema.safeParse({
      name: "Carlos Mendez",
      email: "carlos@example.com",
      message: "Question",
    })
    expect(result.success && result.data.inquiry_type).toBe("general")
  })
})

describe("customerSchema", () => {
  it("accepts a customer with only a company name", () => {
    expect(
      customerSchema.safeParse({ company_name: "Carter BBQ Co." }).success
    ).toBe(true)
  })

  it("rejects a customer with no identifying details", () => {
    expect(customerSchema.safeParse({ phone: "7135550100" }).success).toBe(false)
  })
})

describe("leadSchema", () => {
  it("accepts a lead identified only by phone", () => {
    expect(leadSchema.safeParse({ phone: "7135550100" }).success).toBe(true)
  })

  it("rejects a lead with no name, email or phone", () => {
    expect(leadSchema.safeParse({ company_name: "Anon Co." }).success).toBe(false)
  })
})

describe("trailerSchema", () => {
  const validTrailer = {
    location_id: "b0000000-0000-0000-0000-000000000001",
    unit_number: "FT-999",
    slug: "test-trailer",
    name: "Test Trailer",
  }

  it("accepts a minimal valid trailer", () => {
    expect(trailerSchema.safeParse(validTrailer).success).toBe(true)
  })

  it("rejects a slug with spaces or uppercase", () => {
    expect(
      trailerSchema.safeParse({ ...validTrailer, slug: "Test Trailer" }).success
    ).toBe(false)
  })

  it("coerces empty numeric strings to undefined", () => {
    const result = trailerSchema.safeParse({ ...validTrailer, daily_rate: "" })
    expect(result.success && result.data.daily_rate).toBeUndefined()
  })

  it("rejects negative rates", () => {
    expect(
      trailerSchema.safeParse({ ...validTrailer, daily_rate: "-50" }).success
    ).toBe(false)
  })

  it("defaults minimum rental days to 1", () => {
    const result = trailerSchema.safeParse(validTrailer)
    expect(result.success && result.data.minimum_rental_days).toBe(1)
  })
})
