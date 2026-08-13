import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { createClient } from "@/lib/supabase/server"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = { title: "Your Account" }

export default async function PortalHomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // The layout gates this route too, but layouts and pages render in parallel,
  // so the page cannot assume the layout's check has already run.
  if (!user) redirect("/auth/login?redirect=/portal")

  const [{ data: profile }, { data: customer }] = await Promise.all([
    supabase
      .from("profiles")
      .select("first_name, last_name, email")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("customers")
      .select("id, first_name, last_name, company_name, email, phone, status")
      .eq("auth_user_id", user.id)
      .maybeSingle(),
  ])

  const { data: quotes } = customer
    ? await supabase
        .from("quotes")
        .select("id, quote_number, quote_type, status, total, created_at, trailers(name)")
        .eq("customer_id", customer.id)
        .order("created_at", { ascending: false })
    : { data: null }

  const greetingName =
    profile?.first_name || (customer ? customerDisplayName(customer) : "there")

  return (
    <>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">
          Welcome back, {greetingName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track your quotes and account details here.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Your quotes</CardTitle>
          </CardHeader>
          <CardContent>
            {quotes && quotes.length > 0 ? (
              <ul className="divide-y">
                {quotes.map((quote) => (
                  <li
                    key={quote.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{quote.quote_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatEnumLabel(quote.quote_type)}
                        {quote.trailers?.name ? ` · ${quote.trailers.name}` : ""} ·{" "}
                        {formatDate(quote.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">
                        {formatCurrency(Number(quote.total))}
                      </span>
                      <StatusBadge status={quote.status} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No quotes yet."
                description={
                  customer
                    ? "Quotes we prepare for you will show up here."
                    : "Once we link your account to a customer record, your quotes will appear here."
                }
                action={
                  <Button asChild>
                    <Link href="/quote">Request a quote</Link>
                  </Button>
                }
              />
            )}
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your details</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <dl className="space-y-2">
                <div>
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="font-medium">
                    {[profile?.first_name, profile?.last_name]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="font-medium">{profile?.email ?? user?.email}</dd>
                </div>
                {customer?.phone && (
                  <div>
                    <dt className="text-muted-foreground">Phone</dt>
                    <dd className="font-medium">{customer.phone}</dd>
                  </div>
                )}
              </dl>
              <p className="mt-4 text-xs text-muted-foreground">
                Need something changed? Contact us and we&apos;ll update your
                account.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Coming soon</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li>Rental history and upcoming bookings</li>
                <li>Online booking and payments</li>
                <li>Documents, contracts and insurance uploads</li>
                <li>Rent again in one click</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
