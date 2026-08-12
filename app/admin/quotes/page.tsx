import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { FilePlus2 } from "lucide-react"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  DEFAULT_PAGE_SIZE,
  enumParam,
  firstParam,
  pageRange,
  parsePageParams,
  totalPages,
} from "@/lib/db/pagination"
import {
  customerDisplayName,
  formatCurrency,
  formatDate,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { QUOTE_SORTS, resolveSort } from "@/lib/db/admin-sort"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { DataTable, type Column } from "@/components/admin/data-table"
import { DateRangeFilter } from "@/components/admin/date-range-filter"
import { FilterSelect } from "@/components/admin/filter-select"
import { SearchInput } from "@/components/admin/search-input"
import { SortSelect } from "@/components/admin/sort-select"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"

export const metadata: Metadata = { title: "Quotes" }

type SearchParams = Record<string, string | string[] | undefined>

interface QuoteRow {
  id: string
  quote_number: string
  quote_type: string
  status: string
  total: number
  created_at: string
  expires_at: string | null
  requested_start_date: string | null
  requested_end_date: string | null
  customers: { id: string; first_name: string | null; last_name: string | null; company_name: string | null } | null
  leads: { id: string; first_name: string | null; last_name: string | null; company_name: string | null } | null
  trailers: { name: string } | null
}

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { permissions } = await requirePermission("quotes.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Quotes"
        description="Rental, sale and custom-build quotes across the pipeline."
        actions={
          permissions.has("quotes.edit") && (
            <Button asChild>
              <Link href="/admin/quotes/new">
                <FilePlus2 className="mr-1 size-4" aria-hidden />
                Create quote
              </Link>
            </Button>
          )
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <QuoteList params={params} />
      </Suspense>
    </>
  )
}

async function QuoteList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  const status = enumParam(params.status, [
    "draft",
    "requested",
    "preparing",
    "sent",
    "viewed",
    "accepted",
    "rejected",
    "expired",
    "converted",
  ] as const)
  const type = enumParam(params.type, [
    "rental",
    "sale",
    "custom_build",
    "general",
  ] as const)

  const locationId = firstParam(params.location)
  const dateFrom = firstParam(params.from)
  const dateTo = firstParam(params.to)
  const { spec: sort } = resolveSort(params, QUOTE_SORTS, "newest")

  const { data: locations } = await supabase
    .from("locations")
    .select("id, name")
    .eq("is_active", true)
    .order("name")

  let query = supabase
    .from("quotes")
    .select(
      "id, quote_number, quote_type, status, total, created_at, expires_at, requested_start_date, requested_end_date, customers(id, first_name, last_name, company_name), leads(id, first_name, last_name, company_name), trailers(name)",
      { count: "exact" }
    )

  if (status) query = query.eq("status", status)
  if (type) query = query.eq("quote_type", type)
  if (locationId) query = query.eq("location_id", locationId)
  if (dateFrom) query = query.gte("created_at", `${dateFrom}T00:00:00`)
  if (dateTo) query = query.lte("created_at", `${dateTo}T23:59:59`)

  if (search) {
    const escaped = search.replace(/[%,()]/g, "")
    // Quote number matches directly; matching a customer, lead, company or
    // trailer name means resolving those ids first, because PostgREST can't
    // filter on an embedded relation from the parent query.
    const [customerIds, leadIds, trailerIds] = await Promise.all([
      supabase
        .from("customers")
        .select("id")
        .or(
          `first_name.ilike.%${escaped}%,last_name.ilike.%${escaped}%,company_name.ilike.%${escaped}%`
        )
        .limit(50),
      supabase
        .from("leads")
        .select("id")
        .or(
          `first_name.ilike.%${escaped}%,last_name.ilike.%${escaped}%,company_name.ilike.%${escaped}%`
        )
        .limit(50),
      supabase
        .from("trailers")
        .select("id")
        .or(`name.ilike.%${escaped}%,unit_number.ilike.%${escaped}%`)
        .limit(50),
    ])

    const clauses = [`quote_number.ilike.%${escaped}%`]
    const customerList = (customerIds.data ?? []).map((row) => row.id)
    const leadList = (leadIds.data ?? []).map((row) => row.id)
    const trailerList = (trailerIds.data ?? []).map((row) => row.id)

    if (customerList.length) clauses.push(`customer_id.in.(${customerList.join(",")})`)
    if (leadList.length) clauses.push(`lead_id.in.(${leadList.join(",")})`)
    if (trailerList.length) clauses.push(`trailer_id.in.(${trailerList.join(",")})`)

    query = query.or(clauses.join(","))
  }

  const [from, to] = pageRange(page)
  const { data, count, error } = await query
    .order(sort.column, { ascending: sort.ascending, nullsFirst: false })
    .range(from, to)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load quotes."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = (data ?? []) as unknown as QuoteRow[]

  const partyName = (row: QuoteRow) => {
    if (row.customers) return customerDisplayName(row.customers)
    if (row.leads) return `${customerDisplayName(row.leads)} (lead)`
    return "—"
  }

  const columns: Column<QuoteRow>[] = [
    {
      key: "number",
      header: "Quote",
      cell: (row) => (
        <Link href={`/admin/quotes/${row.id}`} className="font-medium hover:underline">
          {row.quote_number}
        </Link>
      ),
    },
    { key: "party", header: "Customer / lead", cell: partyName },
    {
      key: "trailer",
      header: "Trailer",
      cell: (row) => row.trailers?.name ?? "—",
      hideBelow: "xl",
    },
    { key: "type", header: "Type", cell: (row) => formatEnumLabel(row.quote_type) },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "dates",
      header: "Requested",
      cell: (row) =>
        row.requested_start_date
          ? `${formatDate(row.requested_start_date)} – ${formatDate(row.requested_end_date)}`
          : "—",
      hideBelow: "xl",
    },
    { key: "total", header: "Total", cell: (row) => formatCurrency(Number(row.total)) },
    {
      key: "created",
      header: "Created",
      cell: (row) => formatDate(row.created_at),
      hideBelow: "xl",
    },
    {
      key: "expires",
      header: "Expires",
      cell: (row) => (row.expires_at ? formatDate(row.expires_at) : "—"),
      hideBelow: "xl",
    },
  ]

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Search quote number" />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "draft", label: "Draft" },
            { value: "requested", label: "Requested" },
            { value: "preparing", label: "Preparing" },
            { value: "sent", label: "Sent" },
            { value: "viewed", label: "Viewed" },
            { value: "accepted", label: "Accepted" },
            { value: "rejected", label: "Rejected" },
            { value: "expired", label: "Expired" },
            { value: "converted", label: "Converted" },
          ]}
        />
        <FilterSelect
          paramName="type"
          label="Type"
          allLabel="All types"
          options={[
            { value: "rental", label: "Rental" },
            { value: "sale", label: "Sale" },
            { value: "custom_build", label: "Custom build" },
            { value: "general", label: "General" },
          ]}
        />
        <FilterSelect
          paramName="location"
          label="Location"
          allLabel="All locations"
          options={(locations ?? []).map((location) => ({
            value: location.id,
            label: location.name,
          }))}
        />
        <DateRangeFilter label="Created between" />
        <SortSelect
          options={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
            { value: "number", label: "Quote number" },
            { value: "value_desc", label: "Value: high to low" },
            { value: "value_asc", label: "Value: low to high" },
            { value: "status", label: "Status" },
          ]}
          defaultValue="newest"
        />
        <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {count ?? 0} {count === 1 ? "quote" : "quotes"}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        cardTitle={(row) => (
          <Link href={`/admin/quotes/${row.id}`} className="hover:underline">
            {row.quote_number}
          </Link>
        )}
        emptyState={
          <EmptyState
            title="No quote requests yet."
            description={
              search
                ? "No quotes match your search."
                : "Quotes requested through the website land here automatically."
            }
          />
        }
      />

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count, page.pageSize)}
        searchParams={params}
        basePath="/admin/quotes"
      />
    </>
  )
}
