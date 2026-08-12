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
  result?: {
    available: boolean
    rentalDays: number
    baseDescription: string
    subtotal: number
    fees: FeeLine[]
    depositAmount: number
    total: number
  }
}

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

  try {
    const priced = await estimateRental({
      trailerId: trailer_id,
      startDate: start_date,
      endDate: end_date,
    })

    if (!priced.ok) {
      return { error: priced.reason }
    }

    if (priced.estimate.rentalDays < priced.minimumRentalDays) {
      return {
        error: `This trailer has a ${priced.minimumRentalDays}-day minimum rental.`,
      }
    }

    const available = await isTrailerAvailableForDates(
      trailer_id,
      start_date,
      end_date
    )

    return {
      result: {
        available,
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
      error: "We couldn't check availability right now. Please try again.",
    }
  }
}
