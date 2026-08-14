import type { Metadata } from "next"
import Link from "next/link"
import {
  CalendarPlus,
  FilePlus2,
  FileText,
  Truck,
  UserPlus,
  UserRound,
} from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCurrentUser } from "@/lib/auth/permissions"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import {
  CalendarRange,
  ClipboardList,
  FileCheck,
  KeyRound,
} from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = { title: "Dashboard" }

/** Statuses surfaced in the fleet breakdown, in operational order. */
const TRACKED_STATUSES = [
  "available",
  "hold",
  "reserved",
  "rented",
  "maintenance",
  "inspection",
  "cleaning",
  "for_sale",
  "inactive",
] as const

export default async function AdminDashboardPage() {
  const supabase = await createClient()
  const { permissions } = await getCurrentUser()

  const canViewTrailers = permissions.has("trailers.view")
  const canViewCustomers = permissions.has("customers.view")
  const canViewLeads = permissions.has("leads.view")
  const canViewQuotes = permissions.has("quotes.view")
  const canViewReservations = permissions.has("reservations.view")
  const canViewRentals = permissions.has("rentals.view")
  const canViewDocuments = permissions.has("documents.view")

  const noCount = Promise.resolve({ count: null })

  const [
    totalTrailers,
    availableTrailers,
    rentalTrailers,
    saleTrailers,
    totalCustomers,
    newLeads,
    openQuotes,
    awaitingQuotes,
    activeHolds,
    awaitingApproval,
    awaitingDocuments,
    upcomingRentals,
    activeRentals,
    overdueRentals,
    documentsToReview,
  ] = await Promise.all([
    canViewTrailers
      ? supabase.from("trailers").select("id", { count: "exact", head: true }).is("deleted_at", null)
      : noCount,
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id", { count: "exact", head: true })
          .eq("status", "available")
          .is("deleted_at", null)
      : noCount,
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id", { count: "exact", head: true })
          .eq("rental_enabled", true)
          .is("deleted_at", null)
      : noCount,
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id", { count: "exact", head: true })
          .eq("sale_enabled", true)
          .is("deleted_at", null)
      : noCount,
    canViewCustomers
      ? supabase
          .from("customers")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null)
      : noCount,
    canViewLeads
      ? supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new")
      : noCount,
    canViewQuotes
      ? supabase
          .from("quotes")
          .select("id", { count: "exact", head: true })
          .in("status", ["requested", "preparing", "sent", "viewed"])
      : noCount,
    canViewQuotes
      ? supabase
          .from("quotes")
          .select("id", { count: "exact", head: true })
          .in("status", ["sent", "viewed"])
      : noCount,
    // Live holds: still holding a trailer and not yet lapsed, judged against
    // server time rather than trusting the stored status alone.
    canViewReservations
      ? supabase
          .from("reservations")
          .select("id", { count: "exact", head: true })
          .eq("reservation_status", "temporary_hold")
          .gt("hold_expires_at", new Date().toISOString())
          .is("deleted_at", null)
      : noCount,
    canViewReservations
      ? supabase
          .from("reservations")
          .select("id", { count: "exact", head: true })
          .eq("reservation_status", "awaiting_approval")
          .is("deleted_at", null)
      : noCount,
    canViewReservations
      ? supabase
          .from("reservations")
          .select("id", { count: "exact", head: true })
          .eq("reservation_status", "awaiting_documents")
          .is("deleted_at", null)
      : noCount,
    canViewRentals
      ? supabase
          .from("rentals")
          .select("id", { count: "exact", head: true })
          .in("status", ["approved", "confirmed", "ready_for_pickup", "ready_for_delivery"])
          .gte("start_at", new Date().toISOString())
          .is("deleted_at", null)
      : noCount,
    canViewRentals
      ? supabase
          .from("rentals")
          .select("id", { count: "exact", head: true })
          .eq("status", "active")
          .is("deleted_at", null)
      : noCount,
    canViewRentals
      ? supabase
          .from("rentals")
          .select("id", { count: "exact", head: true })
          .eq("status", "overdue")
          .is("deleted_at", null)
      : noCount,
    canViewDocuments
      ? supabase
          .from("customer_documents")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "pending")
          .neq("status", "replaced")
          .is("deleted_at", null)
      : noCount,
  ])

  // Fleet breakdown: one grouped read rather than nine count queries.
  const { data: statusRows } = canViewTrailers
    ? await supabase.from("trailers").select("status").is("deleted_at", null)
    : { data: null }

  const statusCounts = new Map<string, number>()
  for (const row of statusRows ?? []) {
    statusCounts.set(row.status, (statusCounts.get(row.status) ?? 0) + 1)
  }

  const [recentLeads, recentQuotes, recentTrailers] = await Promise.all([
    canViewLeads
      ? supabase
          .from("leads")
          .select(
            "id, first_name, last_name, company_name, email, lead_type, lead_source, status, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: null }),
    canViewQuotes
      ? supabase
          .from("quotes")
          .select(
            "id, quote_number, quote_type, status, total, created_at, customers(first_name, last_name, company_name), leads(first_name, last_name, company_name), trailers(name)"
          )
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: null }),
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id, name, unit_number, status, updated_at")
          .is("deleted_at", null)
          .order("updated_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: null }),
  ])

  const metrics = [
    { label: "Total trailers", value: totalTrailers.count, href: "/admin/trailers", show: canViewTrailers },
    { label: "Available now", value: availableTrailers.count, href: "/admin/trailers?status=available", show: canViewTrailers },
    { label: "Rental-enabled", value: rentalTrailers.count, href: "/admin/trailers?rental=true", show: canViewTrailers },
    { label: "For sale", value: saleTrailers.count, href: "/admin/trailers?sale=true", show: canViewTrailers },
    { label: "Customers", value: totalCustomers.count, href: "/admin/customers", show: canViewCustomers },
    { label: "New leads", value: newLeads.count, href: "/admin/leads?status=new", show: canViewLeads },
    { label: "Open quotes", value: openQuotes.count, href: "/admin/quotes", show: canViewQuotes },
    { label: "Awaiting customer", value: awaitingQuotes.count, href: "/admin/quotes?status=sent", show: canViewQuotes },
    { label: "Active holds", value: activeHolds.count, href: "/admin/reservations?status=temporary_hold", show: canViewReservations },
    { label: "Awaiting approval", value: awaitingApproval.count, href: "/admin/reservations?status=awaiting_approval", show: canViewReservations },
    { label: "Awaiting documents", value: awaitingDocuments.count, href: "/admin/reservations?status=awaiting_documents", show: canViewReservations },
    { label: "Upcoming rentals", value: upcomingRentals.count, href: "/admin/rentals?status=confirmed", show: canViewRentals },
    { label: "Out with customers", value: activeRentals.count, href: "/admin/rentals?status=active", show: canViewRentals },
    { label: "Overdue", value: overdueRentals.count, href: "/admin/rentals?status=overdue", show: canViewRentals },
    { label: "Documents to review", value: documentsToReview.count, href: "/admin/documents", show: canViewDocuments },
  ].filter((metric) => metric.show)

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Today's picture of the fleet, the pipeline and the inbox."
        actions={
          <>
            {permissions.has("customers.create") && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/customers/new">
                  <UserPlus className="mr-1 size-4" aria-hidden />
                  Add customer
                </Link>
              </Button>
            )}
            {permissions.has("leads.edit") && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/leads/new">
                  <UserRound className="mr-1 size-4" aria-hidden />
                  Add lead
                </Link>
              </Button>
            )}
            {permissions.has("trailers.create") && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/trailers/new">
                  <Truck className="mr-1 size-4" aria-hidden />
                  Add trailer
                </Link>
              </Button>
            )}
            {permissions.has("trailers.edit") && (
              // Blocks belong to a specific trailer, so this lands on the fleet
              // list where one is chosen; its Availability tab does the work.
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/trailers">
                  <CalendarPlus className="mr-1 size-4" aria-hidden />
                  Block a trailer
                </Link>
              </Button>
            )}
            {canViewReservations && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/reservations">
                  <ClipboardList className="mr-1 size-4" aria-hidden />
                  View reservations
                </Link>
              </Button>
            )}
            {canViewRentals && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/rentals">
                  <KeyRound className="mr-1 size-4" aria-hidden />
                  View rentals
                </Link>
              </Button>
            )}
            {canViewDocuments && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/documents">
                  <FileCheck className="mr-1 size-4" aria-hidden />
                  Review documents
                </Link>
              </Button>
            )}
            {permissions.has("calendar.view") && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/calendar">
                  <CalendarRange className="mr-1 size-4" aria-hidden />
                  Open calendar
                </Link>
              </Button>
            )}
            {permissions.has("quotes.edit") && (
              <Button size="sm" asChild>
                <Link href="/admin/quotes/new">
                  <FilePlus2 className="mr-1 size-4" aria-hidden />
                  Create quote
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Link key={metric.label} href={metric.href} className="group">
            <Card className="transition-colors group-hover:border-orange-300">
              <CardHeader className="pb-2">
                <CardDescription>{metric.label}</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {metric.value ?? "—"}
                </CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      {/* Fleet status breakdown */}
      {canViewTrailers && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-base">Trailer status</CardTitle>
            <CardDescription>
              Where every unit in the fleet currently sits.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {TRACKED_STATUSES.map((status) => {
                const count = statusCounts.get(status) ?? 0
                return (
                  <li key={status}>
                    <Link
                      href={`/admin/trailers?status=${status}`}
                      className="flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors hover:border-orange-300"
                    >
                      <span className="min-w-0 truncate text-sm">
                        {formatEnumLabel(status)}
                      </span>
                      <span className="text-lg font-semibold tabular-nums">
                        {count}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {canViewLeads && (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Recent leads</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/leads">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentLeads.data && recentLeads.data.length > 0 ? (
                <ul className="divide-y">
                  {recentLeads.data.map((lead) => (
                    <li key={lead.id} className="py-3 first:pt-0 last:pb-0">
                      <Link
                        href={`/admin/leads/${lead.id}`}
                        className="flex items-start justify-between gap-3 hover:underline"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {customerDisplayName(lead)}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {formatEnumLabel(lead.lead_type)} ·{" "}
                            {formatEnumLabel(lead.lead_source)} ·{" "}
                            {formatDate(lead.created_at)}
                          </p>
                        </div>
                        <StatusBadge status={lead.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No leads yet." />
              )}
            </CardContent>
          </Card>
        )}

        {canViewQuotes && (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Recent quotes</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/quotes">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentQuotes.data && recentQuotes.data.length > 0 ? (
                <ul className="divide-y">
                  {recentQuotes.data.map((quote) => {
                    const party = quote.customers ?? quote.leads
                    return (
                      <li key={quote.id} className="py-3 first:pt-0 last:pb-0">
                        <Link
                          href={`/admin/quotes/${quote.id}`}
                          className="flex items-start justify-between gap-3 hover:underline"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {quote.quote_number}
                              <span className="ml-2 font-normal text-muted-foreground">
                                {party ? customerDisplayName(party) : "—"}
                              </span>
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {formatEnumLabel(quote.quote_type)}
                              {quote.trailers?.name
                                ? ` · ${quote.trailers.name}`
                                : ""}{" "}
                              · {formatCurrency(Number(quote.total))} ·{" "}
                              {formatDate(quote.created_at)}
                            </p>
                          </div>
                          <StatusBadge status={quote.status} />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState title="No open quotes." />
              )}
            </CardContent>
          </Card>
        )}

        {canViewTrailers && (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Recently updated trailers</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/trailers">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentTrailers.data && recentTrailers.data.length > 0 ? (
                <ul className="divide-y">
                  {recentTrailers.data.map((trailer) => (
                    <li key={trailer.id} className="py-3 first:pt-0 last:pb-0">
                      <Link
                        href={`/admin/trailers/${trailer.id}`}
                        className="flex items-start justify-between gap-3 hover:underline"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {trailer.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {trailer.unit_number} ·{" "}
                            {formatDate(trailer.updated_at)}
                          </p>
                        </div>
                        <StatusBadge status={trailer.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No trailers yet." />
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {metrics.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-12 text-center">
            <FileText
              className="mx-auto size-10 text-muted-foreground/60"
              aria-hidden
            />
            <p className="mt-3 text-sm text-muted-foreground">
              Your account has admin access but no data permissions yet. Ask an
              administrator to assign you a role.
            </p>
          </CardContent>
        </Card>
      )}
    </>
  )
}
