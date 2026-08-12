import type { Metadata } from "next"
import Link from "next/link"
import { FilePlus2, FileText, Truck, UserPlus, UserRound } from "lucide-react"

import { createClient } from "@/lib/supabase/server"
import { getCurrentUser } from "@/lib/auth/permissions"
import { customerDisplayName, formatCurrency, formatDate } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { StatusBadge } from "@/components/admin/status-badge"

export const metadata: Metadata = { title: "Dashboard" }

export default async function AdminDashboardPage() {
  const supabase = await createClient()
  const { permissions } = await getCurrentUser()

  const canViewTrailers = permissions.has("trailers.view")
  const canViewCustomers = permissions.has("customers.view")
  const canViewLeads = permissions.has("leads.view")
  const canViewQuotes = permissions.has("quotes.view")

  const [
    totalTrailers,
    availableTrailers,
    rentalTrailers,
    saleTrailers,
    totalCustomers,
    newLeads,
    openQuotes,
    awaitingQuotes,
  ] = await Promise.all([
    canViewTrailers
      ? supabase.from("trailers").select("id", { count: "exact", head: true }).is("deleted_at", null)
      : Promise.resolve({ count: null }),
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id", { count: "exact", head: true })
          .eq("status", "available")
          .is("deleted_at", null)
      : Promise.resolve({ count: null }),
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id", { count: "exact", head: true })
          .eq("rental_enabled", true)
          .is("deleted_at", null)
      : Promise.resolve({ count: null }),
    canViewTrailers
      ? supabase
          .from("trailers")
          .select("id", { count: "exact", head: true })
          .eq("sale_enabled", true)
          .is("deleted_at", null)
      : Promise.resolve({ count: null }),
    canViewCustomers
      ? supabase
          .from("customers")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null)
      : Promise.resolve({ count: null }),
    canViewLeads
      ? supabase
          .from("leads")
          .select("id", { count: "exact", head: true })
          .eq("status", "new")
      : Promise.resolve({ count: null }),
    canViewQuotes
      ? supabase
          .from("quotes")
          .select("id", { count: "exact", head: true })
          .in("status", ["requested", "preparing", "sent", "viewed"])
      : Promise.resolve({ count: null }),
    canViewQuotes
      ? supabase
          .from("quotes")
          .select("id", { count: "exact", head: true })
          .in("status", ["sent", "viewed"])
      : Promise.resolve({ count: null }),
  ])

  const [recentLeads, recentQuotes, recentTrailers] = await Promise.all([
    canViewLeads
      ? supabase
          .from("leads")
          .select("id, first_name, last_name, company_name, email, lead_type, status, created_at")
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: null }),
    canViewQuotes
      ? supabase
          .from("quotes")
          .select("id, quote_number, quote_type, status, total, created_at")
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
    { label: "Sale-enabled", value: saleTrailers.count, href: "/admin/trailers?sale=true", show: canViewTrailers },
    { label: "Customers", value: totalCustomers.count, href: "/admin/customers", show: canViewCustomers },
    { label: "New leads", value: newLeads.count, href: "/admin/leads?status=new", show: canViewLeads },
    { label: "Open quotes", value: openQuotes.count, href: "/admin/quotes", show: canViewQuotes },
    { label: "Awaiting response", value: awaitingQuotes.count, href: "/admin/quotes?status=sent", show: canViewQuotes },
  ].filter((metric) => metric.show)

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="Today's snapshot of the fleet, pipeline and inbox."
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

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        {canViewLeads && (
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">Recent leads</CardTitle>
              </div>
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
                            {lead.email ?? "No email"} · {formatDate(lead.created_at)}
                          </p>
                        </div>
                        <StatusBadge status={lead.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No leads yet.
                </p>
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
                  {recentQuotes.data.map((quote) => (
                    <li key={quote.id} className="py-3 first:pt-0 last:pb-0">
                      <Link
                        href={`/admin/quotes/${quote.id}`}
                        className="flex items-start justify-between gap-3 hover:underline"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {quote.quote_number}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {formatCurrency(Number(quote.total))} ·{" "}
                            {formatDate(quote.created_at)}
                          </p>
                        </div>
                        <StatusBadge status={quote.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No quote requests yet.
                </p>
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
                            {trailer.unit_number} · {formatDate(trailer.updated_at)}
                          </p>
                        </div>
                        <StatusBadge status={trailer.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No trailers yet.
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {metrics.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-12 text-center">
            <FileText className="mx-auto size-10 text-muted-foreground/60" aria-hidden />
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
