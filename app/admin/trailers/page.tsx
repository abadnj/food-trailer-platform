import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Plus } from "lucide-react"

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
import { TRAILER_SORTS, resolveSort } from "@/lib/db/admin-sort"
import { formatCurrency } from "@/lib/utils/format"
import { trailerImageUrl } from "@/lib/utils/images"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { DataTable, type Column } from "@/components/admin/data-table"
import { FilterSelect } from "@/components/admin/filter-select"
import { SearchInput } from "@/components/admin/search-input"
import { SortSelect } from "@/components/admin/sort-select"
import { StatusBadge } from "@/components/admin/status-badge"
import { TrailerImage } from "@/components/trailers/trailer-image"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"

export const metadata: Metadata = { title: "Trailers" }

type SearchParams = Record<string, string | string[] | undefined>

interface TrailerRow {
  id: string
  unit_number: string
  name: string
  status: string
  daily_rate: number | null
  sale_price: number | null
  rental_enabled: boolean
  sale_enabled: boolean
  website_visible: boolean
  featured: boolean
  trailer_categories: { name: string } | null
  locations: { name: string } | null
  trailer_photos: {
    storage_path: string
    alt_text: string | null
    is_primary: boolean
    sort_order: number
    website_visible: boolean
  }[]
}

export default async function TrailersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { permissions } = await requirePermission("trailers.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Trailers"
        description="The full fleet — rentals, sale inventory and out-of-service units."
        actions={
          permissions.has("trailers.create") && (
            <Button asChild>
              <Link href="/admin/trailers/new">
                <Plus className="mr-1 size-4" aria-hidden />
                Add trailer
              </Link>
            </Button>
          )
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <TrailerList params={params} />
      </Suspense>
    </>
  )
}

async function TrailerList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  const status = enumParam(params.status, [
    "available",
    "hold",
    "reserved",
    "rented",
    "maintenance",
    "inspection",
    "cleaning",
    "transport",
    "for_sale",
    "sold",
    "inactive",
    "retired",
  ] as const)
  const category = firstParam(params.category)
  const location = firstParam(params.location)
  const rental = firstParam(params.rental)
  const sale = firstParam(params.sale)
  const featured = firstParam(params.featured)
  const visible = firstParam(params.visible)
  const { spec: sort } = resolveSort(params, TRAILER_SORTS, "unit")

  const [{ data: categories }, { data: locations }] = await Promise.all([
    supabase.from("trailer_categories").select("id, name").order("sort_order"),
    supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
  ])

  let query = supabase
    .from("trailers")
    .select(
      "id, unit_number, name, status, daily_rate, sale_price, rental_enabled, sale_enabled, website_visible, featured, trailer_categories(name), locations!trailers_location_id_fkey(name), trailer_photos(storage_path, alt_text, is_primary, sort_order, website_visible)",
      { count: "exact" }
    )
    .is("deleted_at", null)

  if (status) query = query.eq("status", status)
  if (category) query = query.eq("trailer_category_id", category)
  if (location) query = query.eq("location_id", location)
  if (rental === "true") query = query.eq("rental_enabled", true)
  if (sale === "true") query = query.eq("sale_enabled", true)
  if (featured === "true") query = query.eq("featured", true)
  if (visible === "true") query = query.eq("website_visible", true)
  if (visible === "false") query = query.eq("website_visible", false)

  if (search) {
    const escaped = search.replace(/[%,()]/g, "")
    query = query.or(
      [
        `name.ilike.%${escaped}%`,
        `unit_number.ilike.%${escaped}%`,
        `vin.ilike.%${escaped}%`,
        `manufacturer.ilike.%${escaped}%`,
        `model.ilike.%${escaped}%`,
        `slug.ilike.%${escaped}%`,
      ].join(",")
    )
  }

  const [from, to] = pageRange(page)
  const { data, count, error } = await query
    .order(sort.column, { ascending: sort.ascending, nullsFirst: false })
    .range(from, to)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load trailers."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = (data ?? []) as unknown as TrailerRow[]

  const primaryPhoto = (row: TrailerRow) =>
    [...(row.trailer_photos ?? [])].sort(
      (a, b) =>
        Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
    )[0]

  const columns: Column<TrailerRow>[] = [
    {
      key: "photo",
      header: "Photo",
      cell: (row) => {
        const photo = primaryPhoto(row)
        return (
          <Link
            href={`/admin/trailers/${row.id}`}
            className="relative block size-12 overflow-hidden rounded-md bg-muted"
            tabIndex={-1}
            aria-hidden
          >
            <TrailerImage
              src={trailerImageUrl(photo?.storage_path)}
              alt={photo?.alt_text ?? row.name}
              sizes="48px"
            />
          </Link>
        )
      },
      className: "w-16",
    },
    {
      key: "unit",
      header: "Unit",
      cell: (row) => (
        <Link href={`/admin/trailers/${row.id}`} className="font-medium hover:underline">
          {row.unit_number}
        </Link>
      ),
    },
    {
      key: "name",
      header: "Name",
      cell: (row) => (
        <Link href={`/admin/trailers/${row.id}`} className="hover:underline">
          {row.name}
        </Link>
      ),
    },
    {
      key: "category",
      header: "Category",
      cell: (row) => row.trailer_categories?.name ?? "—",
      hideBelow: "xl",
    },
    {
      key: "location",
      header: "Location",
      cell: (row) => row.locations?.name ?? "—",
      hideBelow: "xl",
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "channels",
      header: "Channels",
      cell: (row) => (
        <div className="flex flex-wrap justify-end gap-1 lg:justify-start">
          {row.rental_enabled && <Badge variant="secondary">Rent</Badge>}
          {row.sale_enabled && <Badge variant="secondary">Sale</Badge>}
          {row.featured && <Badge>Featured</Badge>}
          {!row.website_visible && <Badge variant="outline">Hidden</Badge>}
        </div>
      ),
    },
    {
      key: "price",
      header: "Price",
      cell: (row) =>
        row.rental_enabled
          ? `${formatCurrency(row.daily_rate)}/day`
          : formatCurrency(row.sale_price),
    },
  ]

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Search name, unit number or VIN" />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "available", label: "Available" },
            { value: "reserved", label: "Reserved" },
            { value: "rented", label: "Rented" },
            { value: "maintenance", label: "Maintenance" },
            { value: "inspection", label: "Inspection" },
            { value: "cleaning", label: "Cleaning" },
            { value: "for_sale", label: "For sale" },
            { value: "sold", label: "Sold" },
            { value: "inactive", label: "Inactive" },
            { value: "retired", label: "Retired" },
          ]}
        />
        <FilterSelect
          paramName="category"
          label="Category"
          allLabel="All categories"
          options={(categories ?? []).map((c) => ({ value: c.id, label: c.name }))}
        />
        <FilterSelect
          paramName="location"
          label="Location"
          allLabel="All locations"
          options={(locations ?? []).map((l) => ({ value: l.id, label: l.name }))}
        />
        <FilterSelect
          paramName="rental"
          label="Rental enabled"
          allLabel="Any channel"
          options={[{ value: "true", label: "Rental-enabled" }]}
          className="w-full sm:w-[160px]"
        />
        <FilterSelect
          paramName="sale"
          label="Sale enabled"
          allLabel="Any channel"
          options={[{ value: "true", label: "Sale-enabled" }]}
          className="w-full sm:w-[150px]"
        />
        <FilterSelect
          paramName="featured"
          label="Featured"
          allLabel="Any"
          options={[{ value: "true", label: "Featured only" }]}
          className="w-full sm:w-[140px]"
        />
        <FilterSelect
          paramName="visible"
          label="Website visibility"
          allLabel="Any visibility"
          options={[
            { value: "true", label: "Visible on site" },
            { value: "false", label: "Hidden from site" },
          ]}
          className="w-full sm:w-[170px]"
        />
        <SortSelect
          options={[
            { value: "unit", label: "Unit number" },
            { value: "name", label: "Name A–Z" },
            { value: "newest", label: "Newest first" },
            { value: "status", label: "Status" },
            { value: "rate_desc", label: "Rate: high to low" },
            { value: "rate_asc", label: "Rate: low to high" },
          ]}
          defaultValue="unit"
        />
        <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {count ?? 0} {count === 1 ? "trailer" : "trailers"}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        cardTitle={(row) => (
          <Link href={`/admin/trailers/${row.id}`} className="hover:underline">
            {row.unit_number} — {row.name}
          </Link>
        )}
        emptyState={
          <EmptyState
            title="No trailers found."
            description={
              search
                ? "No trailers match your search."
                : "Add your first trailer to start building the fleet."
            }
            action={
              <Button asChild>
                <Link href="/admin/trailers/new">Add trailer</Link>
              </Button>
            }
          />
        }
      />

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count, page.pageSize)}
        searchParams={params}
        basePath="/admin/trailers"
      />
    </>
  )
}
