"use server"

import { z } from "zod"

import { isTrailerAvailableForDates } from "@/lib/availability"
import { estimateRental } from "@/lib/pricing/server"
import type { FeeLine } from "@/lib/pricing"

const checkSchema = z
  .object({
    trailer_id: z.guid(),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date must be on or after the start date.",
  })

export interface AvailabilityCheckState {
  error?: string
  /** Echoed back so the form can keep the dates the visitor entered. */
  submitted?: { startDate: string; endDate: string }
  result?: {
    available: boolean
    startDate: string
    endDate: string
    rentalDays: number
    baseDescription: string
    subtotal: number
    fees: FeeLine[]
    depositAmount: number
    total: number
  }
}

/**
 * Availability + price estimate for a public visitor.
 *
 * Availability comes from the database function and pricing from the pricing
 * engine, so neither can be spoofed by the client. Failure reasons are kept
 * generic on purpose: a visitor should never learn *why* a trailer is blocked,
 * only that it isn't free.
 */
export async function checkAvailability(
  _prev: AvailabilityCheckState,
  formData: FormData
): Promise<AvailabilityCheckState> {
  const parsed = checkSchema.safeParse({
    trailer_id: formData.get("trailer_id"),
    start_date: formData.get("start_date"),
    end_date: formData.get("end_date"),
  })

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Select valid dates." }
  }

  const { trailer_id, start_date, end_date } = parsed.data
  const submitted = { startDate: start_date, endDate: end_date }

  // Reject past dates here as well as in the browser — the date input's `min`
  // is only a UX hint.
  const today = new Date().toISOString().slice(0, 10)
  if (start_date < today) {
    return { submitted, error: "Choose a start date from today onward." }
  }

  try {
    const priced = await estimateRental({
      trailerId: trailer_id,
      startDate: start_date,
      endDate: end_date,
    })

    if (!priced.ok) {
      return { submitted, error: priced.reason }
    }

    if (priced.estimate.rentalDays < priced.minimumRentalDays) {
      return {
        submitted,
        error: `This trailer has a ${priced.minimumRentalDays}-day minimum rental.`,
      }
    }

    const available = await isTrailerAvailableForDates(
      trailer_id,
      start_date,
      end_date
    )

    return {
      submitted,
      result: {
        available,
        startDate: start_date,
        endDate: end_date,
        rentalDays: priced.estimate.rentalDays,
        baseDescription: priced.estimate.baseDescription,
        subtotal: priced.estimate.subtotal,
        fees: priced.estimate.fees,
        depositAmount: priced.estimate.depositAmount,
        total: priced.estimate.total,
      },
    }
  } catch (err) {
    console.error("Availability check failed:", err)
    return {
      submitted,
      error: "We couldn't check availability right now. Please try again.",
    }
  }
}
