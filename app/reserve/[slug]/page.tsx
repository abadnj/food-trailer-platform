import { redirect } from "next/navigation"

import { getAccessibleReservation } from "@/lib/reservations/access"

/**
 * Entry point: sends the customer to wherever they actually are.
 *
 * The step lives on the reservation row, so returning days later on a different
 * device resumes at the right place — the browser is not holding the progress.
 */
export default async function ReserveIndexPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const reservation = await getAccessibleReservation()

  const step = reservation?.customer_id
    ? (reservation.current_step ?? "documents")
    : "delivery"

  const known = ["delivery", "customer", "documents", "review", "confirmation"]
  redirect(`/reserve/${slug}/${known.includes(step) ? step : "delivery"}`)
}
