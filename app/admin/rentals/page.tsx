import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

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
import { customerDisplayName, formatCurrency, formatDate } from "@/lib/utils/format"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { DataTable, type Column } from "@/components/admin/data-table"
import { DateRangeFilter } from "@/components/admin/date-range-filter"
import { FilterSelect } from "@/components/admin/filter-select"
import { SearchInput } from "@/components/admin/search-input"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"

export const metadata: Metadata = { title: "Rentals" }

type SearchParams = Record<string, string | string[] | undefined>

interface RentalRow {
  id: string
  rental_number: string
  status: string
  approval_status: string
  deposit_status: string
  document_status: string
  start_at: string
  scheduled_end_at: string
  total_amount: number
  customers: {
    id: string
    first_name: string | null
    last_name: string | null
    company_name: string | null
  } | null
  trailers: { name: string; unit_number: string } | null
}

const STATUSES = [
  "pending",
  "approved",
  "confirmed",
  "ready_for_pickup",
  "ready_for_delivery",
  "active",
  "extension_requested",
  "overdue",
  "return_pending",
  "inspection_pending",
  "completed",
  "cancelled",
  "disputed",
] as const

export default async function AdminRentalsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await requirePermission("rentals.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Rentals"
        description="Confirmed agreements, what is out with customers now, and completed history."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <RentalList params={params} />
      </Suspense>
    </>
  )
}

async function RentalList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  const status = enumParam(params.status, STATUSES)
  const locationId = firstParam(params.location)
  const trailerId = firstParam(params.trailer)
  const dateFrom = firstParam(params.from)
  const dateTo = firstParam(params.to)

  const [{ data: locations }, { data: trailers }] = await Promise.all([
    supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
    supabase
      .from("trailers")
      .select("id, name")
      .is("deleted_at", null)
      .order("name"),
  ])

  let query = supabase
    .from("rentals")
    .select(
      "id, rental_number, status, approval_status, deposit_status, document_status, start_at, scheduled_end_at, total_amount, customers(id, first_name, last_name, company_name), trailers(name, unit_number)",
      { count: "exact" }
    )
    .is("deleted_at", null)

  if (status) query = query.eq("status", status)
  if (locationId) query = query.eq("location_id", locationId)
  if (trailerId) query = query.eq("trailer_id", trailerId)
  if (dateFrom) query = query.gte("start_at", `${dateFrom}T00:00:00`)
  if (dateTo) query = query.lte("start_at", `${dateTo}T23:59:59`)

  if (search) {
    const escaped = search.replace(/[%,()]/g, "")
    const [customerIds, trailerIds] = await Promise.all([
      supabase
        .from("customers")
        .select("id")
        .or(
          `first_name.ilike.%${escaped}%,last_name.ilike.%${escaped}%,company_name.ilike.%${escaped}%,email.ilike.%${escaped}%`
        )
        .limit(50),
      supabase
        .from("trailers")
        .select("id")
        .or(`name.ilike.%${escaped}%,unit_number.ilike.%${escaped}%`)
        .limit(50),
    ])

    const clauses = [`rental_number.ilike.%${escaped}%`]
    const customerList = (customerIds.data ?? []).map((row) => row.id)
    const trailerList = (trailerIds.data ?? []).map((row) => row.id)
    if (customerList.length) clauses.push(`customer_id.in.(${customerList.join(",")})`)
    if (trailerList.length) clauses.push(`trailer_id.in.(${trailerList.join(",")})`)
    query = query.or(clauses.join(","))
  }

  const [from, to] = pageRange(page)
  const { data, count, error } = await query
    .order("start_at", { ascending: false })
    .range(from, to)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load rentals."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = (data ?? []) as unknown as RentalRow[]

  const columns: Column<RentalRow>[] = [
    {
      key: "number",
      header: "Rental",
      cell: (row) => (
        <Link
          href={`/admin/rentals/${row.id}`}
          className="font-medium hover:underline"
        >
          {row.rental_number}
        </Link>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (row) => (row.customers ? customerDisplayName(row.customers) : "—"),
    },
    {
      key: "trailer",
      header: "Trailer",
      cell: (row) => row.trailers?.name ?? "—",
      hideBelow: "lg",
    },
    {
      key: "window",
      header: "Dates",
      cell: (row) => (
        <span className="whitespace-nowrap">
          {formatDate(row.start_at)} – {formatDate(row.scheduled_end_at)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "documents",
      header: "Documents",
      cell: (row) => <StatusBadge status={row.document_status} />,
      hideBelow: "xl",
    },
    {
      key: "deposit",
      header: "Deposit",
      cell: (row) => <StatusBadge status={row.deposit_status} />,
      hideBelow: "xl",
    },
    {
      key: "total",
      header: "Total",
      cell: (row) => formatCurrency(Number(row.total_amount)),
      className: "text-right",
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <SearchInput placeholder="Rental, customer or trailer…" />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={STATUSES.map((value) => ({
            value,
            label: value.replace(/_/g, " "),
          }))}
        />
        <FilterSelect
          paramName="trailer"
          label="Trailer"
          allLabel="All trailers"
          options={(trailers ?? []).map((t) => ({ value: t.id, label: t.name }))}
        />
        <FilterSelect
          paramName="location"
          label="Location"
          allLabel="All locations"
          options={(locations ?? []).map((l) => ({ value: l.id, label: l.name }))}
        />
        <DateRangeFilter />
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        cardTitle={(row) => row.rental_number}
        emptyState={
          <EmptyState
            title="No rentals match these filters."
            description="Clear a filter or widen the date range."
          />
        }
      />

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count ?? 0, page.pageSize)}
        searchParams={params}
        basePath="/admin/rentals"
      />
    </div>
  )
}
