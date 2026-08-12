import { Suspense } from "react"
import type { Metadata } from "next"
import { ScrollText, ShieldCheck } from "lucide-react"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  DEFAULT_PAGE_SIZE,
  firstParam,
  pageRange,
  parsePageParams,
  totalPages,
} from "@/lib/db/pagination"
import { formatDateTime, formatEnumLabel } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import {
  AuditDetailDialog,
  changeSummary,
  type AuditRecord,
} from "@/components/admin/audit-detail-dialog"
import { DateRangeFilter } from "@/components/admin/date-range-filter"
import { FilterSelect } from "@/components/admin/filter-select"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"

export const metadata: Metadata = { title: "Audit Log" }

type SearchParams = Record<string, string | string[] | undefined>

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  // Reading the audit trail is an administrative capability, not general staff
  // access — it exposes before/after values across every entity.
  await requirePermission("settings.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Audit log"
        description="Every significant change, who made it and what it changed."
      />
      <Alert className="mb-6">
        <ShieldCheck className="size-4" aria-hidden />
        <AlertDescription>
          This log is append-only. Entries cannot be edited or deleted from the
          admin application — the database grants no update or delete privilege
          on it.
        </AlertDescription>
      </Alert>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AuditList params={params} />
      </Suspense>
    </>
  )
}

async function AuditList({ params }: { params: SearchParams }) {
  const supabase = await createClient()
  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)

  const action = firstParam(params.action)
  const entityType = firstParam(params.entity)
  const userId = firstParam(params.user)
  const from = firstParam(params.from)
  const to = firstParam(params.to)

  let query = supabase
    .from("audit_logs")
    .select(
      "id, action, entity_type, entity_id, previous_values, new_values, ip_address, user_agent, created_at, user_id",
      { count: "exact" }
    )

  if (action) query = query.eq("action", action)
  if (entityType) query = query.eq("entity_type", entityType)
  if (userId === "system") query = query.is("user_id", null)
  else if (userId) query = query.eq("user_id", userId)
  if (from) query = query.gte("created_at", `${from}T00:00:00`)
  if (to) query = query.lte("created_at", `${to}T23:59:59`)

  const [rangeFrom, rangeTo] = pageRange(page)
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(rangeFrom, rangeTo)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load the audit log."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  // Distinct values for the filter dropdowns, and the actors to name.
  const [{ data: distinctRows }, { data: profiles }] = await Promise.all([
    supabase.from("audit_logs").select("action, entity_type").limit(1000),
    supabase.from("profiles").select("id, first_name, last_name, email"),
  ])

  const actions = [
    ...new Set((distinctRows ?? []).map((row) => row.action)),
  ].sort()
  const entityTypes = [
    ...new Set((distinctRows ?? []).map((row) => row.entity_type)),
  ].sort()

  const names = new Map<string, string>()
  for (const profile of profiles ?? []) {
    names.set(
      profile.id,
      [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
        profile.email ||
        "Unknown user"
    )
  }

  const records: AuditRecord[] = (data ?? []).map((row) => ({
    id: row.id,
    action: row.action,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    previous_values: row.previous_values as Record<string, unknown> | null,
    new_values: row.new_values as Record<string, unknown> | null,
    ip_address: row.ip_address,
    user_agent: row.user_agent,
    created_at: row.created_at,
    actorName: row.user_id
      ? (names.get(row.user_id) ?? "Unknown user")
      : "System",
  }))

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <FilterSelect
          paramName="action"
          label="Action"
          allLabel="All actions"
          options={actions.map((value) => ({
            value,
            label: formatEnumLabel(value),
          }))}
          className="w-full sm:w-[220px]"
        />
        <FilterSelect
          paramName="entity"
          label="Entity type"
          allLabel="All entities"
          options={entityTypes.map((value) => ({
            value,
            label: formatEnumLabel(value),
          }))}
        />
        <FilterSelect
          paramName="user"
          label="User"
          allLabel="Anyone"
          options={[
            { value: "system", label: "System (no user)" },
            ...[...names.entries()].map(([id, name]) => ({
              value: id,
              label: name,
            })),
          ]}
        />
        <DateRangeFilter />
        <p className="ml-auto text-sm text-muted-foreground" aria-live="polite">
          {count ?? 0} {count === 1 ? "entry" : "entries"}
        </p>
      </div>

      {records.length > 0 ? (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border bg-background lg:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Audit log entries</caption>
              <thead className="bg-muted/60 text-left">
                <tr>
                  <th scope="col" className="p-3 font-medium">When</th>
                  <th scope="col" className="p-3 font-medium">User</th>
                  <th scope="col" className="p-3 font-medium">Action</th>
                  <th scope="col" className="p-3 font-medium">Entity</th>
                  <th scope="col" className="p-3 font-medium">Changed</th>
                  <th scope="col" className="p-3 font-medium">
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {records.map((record) => (
                  <tr key={record.id}>
                    <td className="whitespace-nowrap p-3 text-muted-foreground">
                      {formatDateTime(record.created_at)}
                    </td>
                    <td className="p-3">{record.actorName}</td>
                    <th scope="row" className="p-3 text-left font-medium">
                      {formatEnumLabel(record.action)}
                    </th>
                    <td className="p-3">
                      <span className="block">
                        {formatEnumLabel(record.entity_type)}
                      </span>
                      {record.entity_id && (
                        <span className="block font-mono text-xs text-muted-foreground">
                          {record.entity_id.slice(0, 8)}…
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-muted-foreground">
                      {changeSummary(record)}
                    </td>
                    <td className="p-3 text-right">
                      <AuditDetailDialog record={record} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="grid gap-3 lg:hidden">
            {records.map((record) => (
              <li key={record.id} className="rounded-lg border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {formatEnumLabel(record.action)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatEnumLabel(record.entity_type)} ·{" "}
                      {formatDateTime(record.created_at)}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {record.actorName} · {changeSummary(record)}
                    </p>
                  </div>
                  <AuditDetailDialog record={record} />
                </div>
              </li>
            ))}
          </ul>

          <PaginationNav
            page={page.page}
            pageCount={totalPages(count, page.pageSize)}
            searchParams={params}
            basePath="/admin/audit-log"
          />
        </>
      ) : (
        <EmptyState
          icon={ScrollText}
          title="No audit entries match these filters."
          description="Significant changes — customer edits, trailer status changes, quote status moves, settings updates — appear here as they happen."
        />
      )}
    </>
  )
}
