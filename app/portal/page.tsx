import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, CalendarCheck, FileText, Truck } from "lucide-react"

import { createAdminClient } from "@/lib/supabase/admin"
import { requirePortalCustomer } from "@/lib/db/portal"
import {
  ACTIVE_RENTAL_STATUSES,
  IN_PROGRESS_RESERVATION_STATUSES,
  loadCustomerDocuments,
} from "@/lib/db/reservations"
import { formatCurrency, formatDate, formatEnumLabel } from "@/lib/utils/format"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { REQUIRED_DOCUMENTS } from "@/components/documents/document-requirements"

export const metadata: Metadata = { title: "Your Account" }

export default async function PortalDashboardPage() {
  const { customerId, email } = await requirePortalCustomer()

  if (!customerId) {
    return (
      <>
        <PageIntro name={null} />
        <EmptyState
          title="Let's get you set up."
          description="Once you request a trailer, your reservations, rentals and documents will all appear here."
          action={
            <Button asChild>
              <Link href="/rentals">Browse rental trailers</Link>
            </Button>
          }
        />
      </>
    )
  }

  const admin = createAdminClient()

  const [
    { data: customer },
    { data: reservations },
    { data: rentals },
    documents,
  ] = await Promise.all([
    admin
      .from("customers")
      .select("first_name, last_name, company_name")
      .eq("id", customerId)
      .maybeSingle(),
    admin
      .from("reservations")
      .select(
        "id, reservation_number, reservation_status, start_at, end_at, estimated_total, hold_expires_at, approval_status, trailers(name, slug)"
      )
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .in("reservation_status", [
        ...IN_PROGRESS_RESERVATION_STATUSES,
        "confirmed",
      ])
      .order("start_at")
      .limit(5),
    admin
      .from("rentals")
      .select(
        "id, rental_number, status, start_at, scheduled_end_at, total_amount, deposit_status, trailers(name, slug)"
      )
      .eq("customer_id", customerId)
      .is("deleted_at", null)
      .order("start_at", { ascending: false })
      .limit(6),
    loadCustomerDocuments(customerId),
  ])

  const today = new Date().toISOString().slice(0, 10)

  const activeRental = (rentals ?? []).find((r) => r.status === "active")
  const upcomingRentals = (rentals ?? []).filter(
    (r) =>
      ACTIVE_RENTAL_STATUSES.includes(
        r.status as (typeof ACTIVE_RENTAL_STATUSES)[number]
      ) &&
      r.status !== "active" &&
      r.start_at.slice(0, 10) >= today
  )
  const pastRentals = (rentals ?? []).filter(
    (r) => r.status === "completed"
  )

  // Document alerts are derived from the documents themselves, so a licence that
  // expired yesterday surfaces without anything needing to be recalculated.
  const alerts: string[] = []
  for (const requirement of REQUIRED_DOCUMENTS) {
    const doc = documents.find(
      (d) => d.document_type === requirement.type && d.status !== "replaced"
    )
    if (!doc) {
      alerts.push(`${requirement.label} hasn't been uploaded yet.`)
    } else if (doc.verification_status === "rejected") {
      alerts.push(`${requirement.label} was rejected and needs replacing.`)
    } else if (doc.expiration_date && doc.expiration_date < today) {
      alerts.push(`${requirement.label} has expired.`)
    }
  }

  const awaitingApproval = (reservations ?? []).filter(
    (r) => r.reservation_status === "awaiting_approval"
  ).length
  const continuable = (reservations ?? []).find((r) =>
    IN_PROGRESS_RESERVATION_STATUSES.includes(
      r.reservation_status as (typeof IN_PROGRESS_RESERVATION_STATUSES)[number]
    )
  )

  return (
    <>
      <PageIntro
        name={customer?.first_name ?? email}
        company={customer?.company_name}
      />

      {alerts.length > 0 && (
        <Alert variant="destructive" className="mb-6">
          <AlertTriangle className="size-4" aria-hidden />
          <AlertTitle>Action needed on your documents</AlertTitle>
          <AlertDescription>
            <div className="w-full space-y-2">
              <ul className="list-disc space-y-1 pl-5">
                {alerts.map((alert) => (
                  <li key={alert}>{alert}</li>
                ))}
              </ul>
              <Button size="sm" asChild>
                <Link href="/portal/documents">Manage documents</Link>
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {awaitingApproval > 0 && (
        <Alert className="mb-6">
          <AlertTitle>
            {awaitingApproval === 1
              ? "A reservation is with our team"
              : `${awaitingApproval} reservations are with our team`}
          </AlertTitle>
          <AlertDescription>
            We&apos;re reviewing and will confirm shortly. Nothing further is
            needed from you right now.
          </AlertDescription>
        </Alert>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {continuable && (
          <Button asChild>
            <Link
              href={`/reserve/${continuable.trailers?.slug ?? ""}`}
            >
              Continue reservation
            </Link>
          </Button>
        )}
        {alerts.length > 0 && (
          <Button variant={continuable ? "outline" : "default"} asChild>
            <Link href="/portal/documents">Upload documents</Link>
          </Button>
        )}
        {activeRental && (
          <Button variant="outline" asChild>
            <Link href={`/portal/rentals/${activeRental.id}`}>
              View current rental
            </Link>
          </Button>
        )}
        <Button variant="outline" asChild>
          <Link href="/rentals">Browse trailers</Link>
        </Button>
        {pastRentals.length > 0 && (
          <Button variant="outline" asChild>
            <Link href="/portal/rentals">Rent again</Link>
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Truck className="size-4" aria-hidden />
              {activeRental ? "Current rental" : "Upcoming rentals"}
            </CardTitle>
            <Button variant="link" size="sm" className="px-0" asChild>
              <Link href="/portal/rentals">All rentals</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {activeRental ? (
              <RentalRow rental={activeRental} />
            ) : upcomingRentals.length > 0 ? (
              <ul className="divide-y">
                {upcomingRentals.map((rental) => (
                  <li key={rental.id} className="py-2 first:pt-0 last:pb-0">
                    <RentalRow rental={rental} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No rentals booked yet."
                description="Once a reservation is confirmed it becomes a rental and shows up here."
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarCheck className="size-4" aria-hidden />
              Reservations
            </CardTitle>
            <Button variant="link" size="sm" className="px-0" asChild>
              <Link href="/portal/reservations">All reservations</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {(reservations ?? []).length > 0 ? (
              <ul className="divide-y">
                {reservations!.map((reservation) => (
                  <li
                    key={reservation.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/portal/reservations/${reservation.id}`}
                        className="font-medium hover:underline"
                      >
                        {reservation.reservation_number}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {reservation.trailers?.name} ·{" "}
                        {formatDate(reservation.start_at)} –{" "}
                        {formatDate(reservation.end_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatCurrency(Number(reservation.estimated_total))}
                      </span>
                      <StatusBadge status={reservation.reservation_status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No reservations in progress."
                description="Pick your dates on any trailer and we'll hold it while you finish."
                action={
                  <Button size="sm" asChild>
                    <Link href="/rentals">Find a trailer</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4" aria-hidden />
              Documents
            </CardTitle>
            <Button variant="link" size="sm" className="px-0" asChild>
              <Link href="/portal/documents">Manage</Link>
            </Button>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2 sm:grid-cols-3">
              {REQUIRED_DOCUMENTS.map((requirement) => {
                const doc = documents.find(
                  (d) =>
                    d.document_type === requirement.type &&
                    d.status !== "replaced"
                )
                return (
                  <li
                    key={requirement.type}
                    className="rounded-md border px-3 py-2 text-sm"
                  >
                    <p className="font-medium">{requirement.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {!doc
                        ? "Not uploaded"
                        : doc.expiration_date && doc.expiration_date < today
                          ? "Expired"
                          : formatEnumLabel(doc.verification_status)}
                    </p>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      {pastRentals.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-base">Recent rental history</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {pastRentals.slice(0, 3).map((rental) => (
                <li key={rental.id} className="py-2 first:pt-0 last:pb-0">
                  <RentalRow rental={rental} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  )
}

function PageIntro({
  name,
  company,
}: {
  name: string | null
  company?: string | null
}) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-bold tracking-tight">
        {name ? `Welcome back, ${name}` : "Your account"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {company
          ? `${company} — reservations, rentals and documents in one place.`
          : "Reservations, rentals and documents in one place."}
      </p>
    </div>
  )
}

function RentalRow({
  rental,
}: {
  rental: {
    id: string
    rental_number: string
    status: string
    start_at: string
    scheduled_end_at: string
    total_amount: number
    trailers: { name: string } | null
  }
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <Link
          href={`/portal/rentals/${rental.id}`}
          className="font-medium hover:underline"
        >
          {rental.rental_number}
        </Link>
        <p className="text-xs text-muted-foreground">
          {rental.trailers?.name} · {formatDate(rental.start_at)} –{" "}
          {formatDate(rental.scheduled_end_at)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">
          {formatCurrency(Number(rental.total_amount))}
        </span>
        <StatusBadge status={rental.status} />
      </div>
    </div>
  )
}
