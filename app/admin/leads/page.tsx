import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { UserRoundPlus } from "lucide-react"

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
import { normalizePhone } from "@/lib/utils/normalize"
import { customerDisplayName, formatDate, formatEnumLabel } from "@/lib/utils/format"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { DataTable, type Column } from "@/components/admin/data-table"
import { FilterSelect } from "@/components/admin/filter-select"
import { LEAD_SORTS, resolveSort } from "@/lib/db/admin-sort"
import { SearchInput } from "@/components/admin/search-input"
import { SortSelect } from "@/components/admin/sort-select"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"

export const metadata: Metadata = { title: "Leads" }

type SearchParams = Record<string, string | string[] | undefined>

interface LeadRow {
  id: string
  first_name: string | null
  last_name: string | null
  company_name: string | null
  email: string | null
  phone: string | null
  lead_type: string
  lead_source: string
  status: string
  assigned_to: string | null
  created_at: string
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const { permissions } = await requirePermission("leads.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Leads"
        description="Inbound inquiries from the website, phone and campaigns."
        actions={
          permissions.has("leads.edit") && (
            <Button asChild>
              <Link href="/admin/leads/new">
                <UserRoundPlus className="mr-1 size-4" aria-hidden />
                Add lead
              </Link>
            </Button>
          )
        }
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <LeadList params={params} />
      </Suspense>
    </>
  )
}

async function LeadList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  const status = enumParam(params.status, [
    "new",
    "contacted",
    "qualified",
    "unqualified",
    "converted",
    "lost",
  ] as const)
  const type = enumParam(params.type, [
    "rental",
    "trailer_sale",
    "custom_build",
    "general",
  ] as const)
  const source = enumParam(params.source, [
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
  const assigned = firstParam(params.assigned)
  const { spec: sort } = resolveSort(params, LEAD_SORTS, "newest")

  // Staff list for the assignee filter and the assigned-user column.
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, email")

  const staffNames = new Map<string, string>()
  for (const profile of profiles ?? []) {
    staffNames.set(
      profile.id,
      [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
        profile.email ||
        "Unknown user"
    )
  }

  let query = supabase
    .from("leads")
    .select(
      "id, first_name, last_name, company_name, email, phone, lead_type, lead_source, status, assigned_to, created_at",
      { count: "exact" }
    )

  if (status) query = query.eq("status", status)
  if (type) query = query.eq("lead_type", type)
  if (source) query = query.eq("lead_source", source)
  if (assigned === "unassigned") query = query.is("assigned_to", null)
  else if (assigned === "assigned") query = query.not("assigned_to", "is", null)
  else if (assigned) query = query.eq("assigned_to", assigned)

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
        title="We couldn't load leads."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = (data ?? []) as LeadRow[]

  const columns: Column<LeadRow>[] = [
    {
      key: "name",
      header: "Name",
      cell: (row) => (
        <Link href={`/admin/leads/${row.id}`} className="font-medium hover:underline">
          {customerDisplayName(row)}
        </Link>
      ),
    },
    { key: "email", header: "Email", cell: (row) => row.email ?? "—", hideBelow: "xl" },
    { key: "phone", header: "Phone", cell: (row) => row.phone ?? "—", hideBelow: "xl" },
    { key: "type", header: "Type", cell: (row) => formatEnumLabel(row.lead_type) },
    { key: "source", header: "Source", cell: (row) => formatEnumLabel(row.lead_source) },
    { key: "status", header: "Status", cell: (row) => <StatusBadge status={row.status} /> },
    {
      key: "assigned",
      header: "Assigned to",
      cell: (row) =>
        row.assigned_to
          ? (staffNames.get(row.assigned_to) ?? "Unknown user")
          : "Unassigned",
      hideBelow: "xl",
    },
    { key: "created", header: "Received", cell: (row) => formatDate(row.created_at) },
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
            { value: "new", label: "New" },
            { value: "contacted", label: "Contacted" },
            { value: "qualified", label: "Qualified" },
            { value: "unqualified", label: "Unqualified" },
            { value: "converted", label: "Converted" },
            { value: "lost", label: "Lost" },
          ]}
        />
        <FilterSelect
          paramName="type"
          label="Type"
          allLabel="All types"
          options={[
            { value: "rental", label: "Rental" },
            { value: "trailer_sale", label: "Trailer sale" },
            { value: "custom_build", label: "Custom build" },
            { value: "general", label: "General" },
          ]}
        />
        <FilterSelect
          paramName="source"
          label="Source"
          allLabel="All sources"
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
        <FilterSelect
          paramName="assigned"
          label="Assignment"
          allLabel="Anyone"
          options={[
            { value: "assigned", label: "Anyone assigned" },
            { value: "unassigned", label: "Unassigned" },
            ...[...staffNames.entries()].map(([id, name]) => ({
              value: id,
              label: name,
            })),
          ]}
          className="w-full sm:w-[170px]"
        />
        <SortSelect
          options={[
            { value: "newest", label: "Newest first" },
            { value: "oldest", label: "Oldest first" },
            { value: "name", label: "Name A–Z" },
            { value: "status", label: "Status" },
            { value: "type", label: "Lead type" },
          ]}
          defaultValue="newest"
        />
        <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {count ?? 0} {count === 1 ? "lead" : "leads"}
        </p>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        cardTitle={(row) => (
          <Link href={`/admin/leads/${row.id}`} className="hover:underline">
            {customerDisplayName(row)}
          </Link>
        )}
        emptyState={
          <EmptyState
            title="No leads found."
            description={
              search
                ? "No leads match your search."
                : "New inquiries from the website and contact form land here."
            }
          />
        }
      />

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count, page.pageSize)}
        searchParams={params}
        basePath="/admin/leads"
      />
    </>
  )
}
