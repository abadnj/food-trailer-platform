import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { createAdminClient } from "@/lib/supabase/admin"
import { getAccessibleReservation, holdHasExpired } from "@/lib/reservations/access"
import { formatCurrency, formatDate } from "@/lib/utils/format"
import { HoldCountdown } from "@/components/reservations/hold-countdown"
import { ExpiredHoldNotice } from "@/components/reservations/expired-hold-notice"
import { ReserveStepNav } from "@/components/reservations/step-nav"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { trailerImageUrl } from "@/lib/utils/images"
import { TrailerImage } from "@/components/trailers/trailer-image"

export const metadata: Metadata = {
  title: { default: "Reserve", template: "%s | Reserve" },
  robots: { index: false, follow: false },
}

/**
 * Shell for the reservation flow.
 *
 * Resolves entitlement once, here, via getAccessibleReservation — which accepts
 * either a signed-in owner or the httpOnly cookie for an unclaimed in-progress
 * reservation. Every step therefore renders only for someone entitled to it, and
 * no step has to re-derive that itself.
 *
 * Expiry is also handled once: if the hold has lapsed against server time, the
 * flow stops here rather than letting a customer fill in three more steps
 * against a reservation that no longer holds the trailer.
 */
export default async function ReserveLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const reservation = await getAccessibleReservation()

  const admin = createAdminClient()
  const { data: trailer } = await admin
    .from("trailers")
    .select("id, name, slug, unit_number, minimum_rental_days")
    .eq("slug", slug)
    .is("deleted_at", null)
    .maybeSingle()

  if (!trailer) notFound()

  // No entitled reservation: send the customer back to pick dates rather than
  // showing an empty flow.
  if (!reservation) {
    return (
      <Shell trailerName={trailer.name}>
        <Alert>
          <AlertTitle>Let&apos;s start with your dates</AlertTitle>
          <AlertDescription>
            <div className="space-y-3">
              <p>
                We don&apos;t have a reservation in progress for this browser.
                Choose your dates and we&apos;ll hold the trailer while you
                finish.
              </p>
              <Button asChild>
                <Link href={`/rentals/${trailer.slug}#availability`}>
                  Check availability
                </Link>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </Shell>
    )
  }

  if (holdHasExpired(reservation)) {
    return (
      <Shell trailerName={trailer.name}>
        <ExpiredHoldNotice trailerSlug={trailer.slug} />
      </Shell>
    )
  }

  const { data: photo } = await admin
    .from("trailer_photos")
    .select("storage_path")
    .eq("trailer_id", reservation.trailer_id)
    .eq("is_primary", true)
    .maybeSingle()

  return (
    <Shell trailerName={trailer.name}>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <ReserveStepNav
            slug={trailer.slug}
            completedSteps={reservation.completed_steps ?? []}
            hasCustomer={reservation.customer_id !== null}
          />
          <div className="mt-6">{children}</div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="flex gap-3">
                <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted">
                  <TrailerImage
                    src={trailerImageUrl(photo?.storage_path)}
                    alt={trailer.name}
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{trailer.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Unit {trailer.unit_number}
                  </p>
                  <p className="mt-1 text-xs font-medium">
                    {reservation.reservation_number}
                  </p>
                </div>
              </div>

              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Start</dt>
                  <dd className="font-medium">
                    {formatDate(reservation.start_at)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Return</dt>
                  <dd className="font-medium">
                    {formatDate(reservation.end_at)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t pt-1.5">
                  <dt className="text-muted-foreground">Estimated total</dt>
                  <dd className="font-semibold">
                    {formatCurrency(Number(reservation.estimated_total))}
                  </dd>
                </div>
                {Number(reservation.deposit_required) > 0 && (
                  <div className="flex justify-between gap-3 text-xs text-muted-foreground">
                    <dt>Includes refundable deposit</dt>
                    <dd>
                      {formatCurrency(Number(reservation.deposit_required))}
                    </dd>
                  </div>
                )}
              </dl>

              {reservation.hold_expires_at && (
                <div className="rounded-md border bg-muted/40 px-3 py-2">
                  <HoldCountdown expiresAt={reservation.hold_expires_at} />
                  <p className="mt-1 text-xs text-muted-foreground">
                    We hold the trailer until then. Nothing is charged yet.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </Shell>
  )
}

function Shell({
  children,
  trailerName,
}: {
  children: React.ReactNode
  trailerName: string
}) {
  return (
    <div className="min-h-svh bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="font-semibold tracking-tight">
            Lone Star Food Trailers
          </Link>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/rentals">Browse trailers</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold tracking-tight">
          Reserve {trailerName}
        </h1>
        {children}
      </main>
    </div>
  )
}
