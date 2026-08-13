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
import { HoldCountdown } from "@/components/reservations/hold-countdown"

export const metadata: Metadata = { title: "Reservations" }

type SearchParams = Record<string, string | string[] | undefined>

interface ReservationRow {
  id: string
  reservation_number: string
  reservation_status: string
  approval_status: string
  deposit_status: string
  start_at: string
  end_at: string
  estimated_total: number
  hold_expires_at: string | null
  source: string
  created_at: string
  pickup_or_delivery: string
  customers: {
    id: string
    first_name: string | null
    last_name: string | null
    company_name: string | null
  } | null
  trailers: { name: string; unit_number: string } | null
  locations: { name: string } | null
}

const STATUSES = [
  "draft",
  "temporary_hold",
  "awaiting_documents",
  "awaiting_contract",
  "awaiting_payment",
  "awaiting_approval",
  "confirmed",
  "expired",
  "cancelled",
  "converted",
] as const

export default async function AdminReservationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await requirePermission("reservations.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Reservations"
        description="Holds, requests awaiting approval, and confirmed bookings not yet converted."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ReservationList params={params} />
      </Suspense>
    </>
  )
}

async function ReservationList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  const status = enumParam(params.status, STATUSES)
  const source = enumParam(params.source, [
    "website",
    "admin",
    "phone",
    "email",
    "walk_in",
    "repeat_customer",
    "other",
  ] as const)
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
      .eq("rental_enabled", true)
      .order("name"),
  ])

  let query = supabase
    .from("reservations")
    .select(
      "id, reservation_number, reservation_status, approval_status, deposit_status, start_at, end_at, estimated_total, hold_expires_at, source, created_at, pickup_or_delivery, customers(id, first_name, last_name, company_name), trailers(name, unit_number), locations(name)",
      { count: "exact" }
    )
    .is("deleted_at", null)

  if (status) query = query.eq("reservation_status", status)
  if (source) query = query.eq("source", source)
  if (locationId) query = query.eq("location_id", locationId)
  if (trailerId) query = query.eq("trailer_id", trailerId)
  // Filters the rental window, which is what staff mean by a date range here —
  // not when the request happened to be created.
  if (dateFrom) query = query.gte("start_at", `${dateFrom}T00:00:00`)
  if (dateTo) query = query.lte("start_at", `${dateTo}T23:59:59`)

  if (search) {
    const escaped = search.replace(/[%,()]/g, "")
    // Customer and trailer names live on embedded relations, which PostgREST
    // can't filter from the parent query, so resolve those ids first.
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

    const clauses = [`reservation_number.ilike.%${escaped}%`]
    const customerList = (customerIds.data ?? []).map((row) => row.id)
    const trailerList = (trailerIds.data ?? []).map((row) => row.id)
    if (customerList.length) clauses.push(`customer_id.in.(${customerList.join(",")})`)
    if (trailerList.length) clauses.push(`trailer_id.in.(${trailerList.join(",")})`)
    query = query.or(clauses.join(","))
  }

  const [from, to] = pageRange(page)
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load reservations."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = (data ?? []) as unknown as ReservationRow[]

  const columns: Column<ReservationRow>[] = [
    {
      key: "number",
      header: "Reservation",
      cell: (row) => (
        <Link
          href={`/admin/reservations/${row.id}`}
          className="font-medium hover:underline"
        >
          {row.reservation_number}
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
          {formatDate(row.start_at)} – {formatDate(row.end_at)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.reservation_status} />,
    },
    {
      key: "hold",
      header: "Hold",
      cell: (row) =>
        row.reservation_status === "temporary_hold" && row.hold_expires_at ? (
          <HoldCountdown expiresAt={row.hold_expires_at} />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      hideBelow: "xl",
    },
    {
      key: "approval",
      header: "Approval",
      cell: (row) => <StatusBadge status={row.approval_status} />,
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
      cell: (row) => formatCurrency(Number(row.estimated_total)),
      className: "text-right",
    },
    {
      key: "created",
      header: "Created",
      cell: (row) => formatDate(row.created_at),
      hideBelow: "xl",
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <SearchInput placeholder="Reservation, customer or trailer…" />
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
        <FilterSelect
          paramName="source"
          label="Source"
          allLabel="All sources"
          options={[
            { value: "website", label: "Website" },
            { value: "admin", label: "Admin" },
            { value: "phone", label: "Phone" },
            { value: "email", label: "Email" },
            { value: "walk_in", label: "Walk in" },
            { value: "repeat_customer", label: "Repeat customer" },
          ]}
        />
        <DateRangeFilter />
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        cardTitle={(row) => row.reservation_number}
        emptyState={
          <EmptyState
            title="No reservations match these filters."
            description="Clear a filter or widen the date range."
          />
        }
      />

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count ?? 0, page.pageSize)}
        searchParams={params}
        basePath="/admin/reservations"
      />
    </div>
  )
}
