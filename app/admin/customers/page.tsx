import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { UserPlus } from "lucide-react"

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
import { CUSTOMER_SORTS, resolveSort } from "@/lib/db/admin-sort"
import { normalizePhone } from "@/lib/utils/normalize"
import {
  customerDisplayName,
  formatDate,
  formatEnumLabel,
} from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { DataTable, type Column } from "@/components/admin/data-table"
import { FilterSelect } from "@/components/admin/filter-select"
import { SearchInput } from "@/components/admin/search-input"
import { SortSelect } from "@/components/admin/sort-select"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"

export const metadata: Metadata = { title: "Customers" }

type SearchParams = Record<string, string | string[] | undefined>

interface CustomerRow {
  id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  email: string | null
  phone: string | null
  customer_type: string
  status: string
  source: string | null
  lead_source: string | null
  created_at: string
}

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { permissions } = await requirePermission("customers.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Customers"
        description="Everyone who has rented, bought or asked for a quote."
        actions={
          permissions.has("customers.create") && (
            <Button asChild>
              <Link href="/admin/customers/new">
                <UserPlus className="mr-1 size-4" aria-hidden />
                Add customer
              </Link>
            </Button>
          )
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <CustomerList params={params} />
      </Suspense>
    </>
  )
}

async function CustomerList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  const status = enumParam(params.status, [
    "lead",
    "active",
    "inactive",
    "blocked",
    "archived",
  ] as const)
  const type = enumParam(params.type, ["individual", "business"] as const)
  const source = firstParam(params.source)
  const leadSource = enumParam(params.lead_source, [
    "website",
    "facebook",
    "instagram",
    "phone",
    "sms",
    "referral",
    "organic",
    "paid_search",
    "direct",
    "walk_in",
    "other",
  ] as const)
  const { spec: sort } = resolveSort(params, CUSTOMER_SORTS, "newest")

  let query = supabase
    .from("customers")
    .select(
      "id, first_name, last_name, company_name, email, phone, customer_type, status, source, lead_source, created_at",
      { count: "exact" }
    )
    .is("deleted_at", null)

  if (status) query = query.eq("status", status)
  if (type) query = query.eq("customer_type", type)
  if (source) query = query.eq("source", source)
  if (leadSource) query = query.eq("lead_source", leadSource)

  if (search) {
    const digits = normalizePhone(search)
    const escaped = search.replace(/[%,]/g, "")
    const clauses = [
      `first_name.ilike.%${escaped}%`,
      `last_name.ilike.%${escaped}%`,
      `company_name.ilike.%${escaped}%`,
      `email.ilike.%${escaped}%`,
    ]
    if (digits) clauses.push(`normalized_phone.like.%${digits}%`)
    query = query.or(clauses.join(","))
  }

  const [from, to] = pageRange(page)
  const { data, count, error } = await query
    .order(sort.column, { ascending: sort.ascending, nullsFirst: false })
    .range(from, to)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load customers."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = (data ?? []) as CustomerRow[]

  const columns: Column<CustomerRow>[] = [
    {
      key: "name",
      header: "Name",
      cell: (row) => (
        <Link
          href={`/admin/customers/${row.id}`}
          className="font-medium hover:underline"
        >
          {customerDisplayName(row)}
        </Link>
      ),
    },
    {
      key: "email",
      header: "Email",
      cell: (row) => row.email ?? "—",
      hideBelow: "xl",
    },
    { key: "phone", header: "Phone", cell: (row) => row.phone ?? "—" },
    {
      key: "type",
      header: "Type",
      cell: (row) => (row.customer_type === "business" ? "Business" : "Individual"),
    },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "source",
      header: "Source",
      cell: (row) =>
        row.source ?? (row.lead_source ? formatEnumLabel(row.lead_source) : "—"),
      hideBelow: "xl",
    },
    {
      key: "created",
      header: "Added",
      cell: (row) => formatDate(row.created_at),
      hideBelow: "xl",
    },
  ]

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput placeholder="Search name, company, email or phone" />
        <FilterSelect
          paramName="status"
          label="Status"
          allLabel="All statuses"
          options={[
            { value: "lead", label: "Lead" },
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
            { value: "blocked", label: "Blocked" },
            { value: "archived", label: "Archived" },
          ]}
        />
        <FilterSelect
          paramName="type"
          label="Type"
          allLabel="All types"
          options={[
            { value: "individual", label: "Individual" },
            { value: "business", label: "Business" },
          ]}
        />
        <FilterSelect
          paramName="lead_source"
          label="Lead source"
          allLabel="All lead sources"
          options={[
            { value: "website", label: "Website" },
            { value: "facebook", label: "Facebook" },
            { value: "instagram", label: "Instagram" },
            { value: "phone", label: "Phone" },
            { value: "referral", label: "Referral" },
            { value: "organic", label: "Organic" },
            { value: "paid_search", label: "Paid search" },
            { value: "walk_in", label: "Walk-in" },
            { value: "other", label: "Other" },
          ]}
        />
        <SortSelect
          options={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
            { value: "name", label: "Name A–Z" },
            { value: "company", label: "Company A–Z" },
            { value: "status", label: "Status" },
          ]}
          defaultValue="newest"
        />
        <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {count ?? 0} {count === 1 ? "customer" : "customers"}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        cardTitle={(row) => (
          <Link href={`/admin/customers/${row.id}`} className="hover:underline">
            {customerDisplayName(row)}
          </Link>
        )}
        emptyState={
          <EmptyState
            title="No customers found."
            description={
              search
                ? "No customers match your search. Try a different name, email or phone."
                : "Customers appear here once they're added or converted from a lead."
            }
          />
        }
      />

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count, page.pageSize)}
        searchParams={params}
        basePath="/admin/customers"
      />
    </>
  )
}
