import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2 } from "lucide-react"

import { createAdminClient } from "@/lib/supabase/admin"
import { getAccessibleReservation } from "@/lib/reservations/access"
import { createClient } from "@/lib/supabase/server"
import { formatCurrency, formatDate, formatEnumLabel } from "@/lib/utils/format"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = { title: "Reservation received" }

/**
 * Confirmation.
 *
 * Reads the reservation directly rather than relying on the flow layout, because
 * a submitted reservation is no longer "in progress" and so no longer matches the
 * cookie-based entitlement rule — the signed-in owner is the reader here.
 */
export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const admin = createAdminClient()

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let reservation = await getAccessibleReservation()

  // After submission the status leaves the in-progress set, so fall back to the
  // owner's most recent reservation for this trailer.
  if (!reservation && user) {
    const { data: customer } = await admin
      .from("customers")
      .select("id")
      .eq("auth_user_id", user.id)
      .is("deleted_at", null)
      .maybeSingle()

    if (customer) {
      const { data: trailer } = await admin
        .from("trailers")
        .select("id")
        .eq("slug", slug)
        .maybeSingle()

      if (trailer) {
        const { data } = await admin
          .from("reservations")
          .select("*")
          .eq("customer_id", customer.id)
          .eq("trailer_id", trailer.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
        reservation = data
      }
    }
  }

  if (!reservation) {
    return (
      <Alert>
        <AlertTitle>We couldn&apos;t find that reservation</AlertTitle>
        <AlertDescription>
          <div className="space-y-3">
            <p>Sign in to see your reservations, or start a new one.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/portal/reservations">Go to my account</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/rentals">Browse trailers</Link>
              </Button>
            </div>
          </div>
        </AlertDescription>
      </Alert>
    )
  }

  const nextSteps = nextStepsFor(reservation.reservation_status)

  return (
    <section className="space-y-6">
      <div className="rounded-lg border border-emerald-600/30 bg-emerald-600/5 p-6">
        <div className="flex items-start gap-3">
          <CheckCircle2
            className="mt-0.5 size-6 shrink-0 text-emerald-600"
            aria-hidden
          />
          <div>
            <h2 className="text-lg font-semibold">
              Reservation {reservation.reservation_number} received
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We&apos;ve got your request and your dates are recorded. Nothing
              has been charged.
            </p>
          </div>
        </div>
      </div>

      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border bg-background p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Rental period
          </dt>
          <dd className="mt-1 text-sm">
            {formatDate(reservation.start_at)} — {formatDate(reservation.end_at)}
          </dd>
        </div>
        <div className="rounded-lg border bg-background p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Status
          </dt>
          <dd className="mt-1 text-sm">
            {formatEnumLabel(reservation.reservation_status)}
          </dd>
        </div>
        <div className="rounded-lg border bg-background p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Estimated total
          </dt>
          <dd className="mt-1 text-sm">
            {formatCurrency(Number(reservation.estimated_total))}
          </dd>
        </div>
        <div className="rounded-lg border bg-background p-4">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {reservation.pickup_or_delivery === "delivery"
              ? "Delivery"
              : "Collection"}
          </dt>
          <dd className="mt-1 text-sm">
            {reservation.pickup_or_delivery === "delivery"
              ? "We'll deliver to you"
              : "You'll collect from our yard"}
          </dd>
        </div>
      </dl>

      <div className="rounded-lg border bg-background p-4">
        <h3 className="text-sm font-semibold">What happens next</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
          {nextSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/portal/reservations/${reservation.id}`}>
            View this reservation
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/portal">Go to my account</Link>
        </Button>
      </div>
    </section>
  )
}

/** Honest next steps for the state the reservation actually reached. */
function nextStepsFor(status: string): string[] {
  switch (status) {
    case "awaiting_documents":
      return [
        "Upload the remaining documents from your account.",
        "We review them, usually within one business day.",
        "Once approved, we confirm your reservation and arrange collection or delivery.",
      ]
    case "awaiting_approval":
      return [
        "Our team reviews your reservation and documents.",
        "We'll contact you if we need anything else.",
        "Once approved, we confirm your booking and arrange collection or delivery.",
      ]
    case "awaiting_payment":
      return [
        "We'll be in touch to arrange the security deposit.",
        "Your reservation is confirmed once the deposit is settled.",
      ]
    case "confirmed":
      return [
        "Your reservation is confirmed.",
        "We'll contact you before your start date to arrange collection or delivery.",
      ]
    default:
      return [
        "Our team will review your reservation and be in touch.",
        "You can track its progress from your account at any time.",
      ]
  }
}
