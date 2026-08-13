import { Suspense } from "react"
import type { Metadata } from "next"
import Link from "next/link"

import { requirePermission } from "@/lib/auth/permissions"
import { createAdminClient } from "@/lib/supabase/admin"
import { labelForType } from "@/lib/documents/shared"
import {
  DEFAULT_PAGE_SIZE,
  enumParam,
  firstParam,
  pageRange,
  parsePageParams,
  totalPages,
} from "@/lib/db/pagination"
import { customerDisplayName, formatDate, formatDateTime } from "@/lib/utils/format"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { FilterSelect } from "@/components/admin/filter-select"
import { SearchInput } from "@/components/admin/search-input"
import { EmptyState } from "@/components/shared/empty-state"
import { PaginationNav } from "@/components/shared/pagination-nav"
import { DocumentPreviewButton } from "@/components/documents/document-preview-button"
import { DocumentStatusBadge } from "@/components/documents/document-status-badge"
import { DocumentReviewControls } from "@/components/admin/document-review-controls"

export const metadata: Metadata = { title: "Documents" }

type SearchParams = Record<string, string | string[] | undefined>

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await requirePermission("documents.view")
  const params = await searchParams

  return (
    <>
      <AdminPageHeader
        title="Documents"
        description="Driver's licences and insurance awaiting review, and everything already decided."
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <DocumentQueue params={params} />
      </Suspense>
    </>
  )
}

async function DocumentQueue({ params }: { params: SearchParams }) {
  const { permissions } = await requirePermission("documents.view")
  const admin = createAdminClient()

  const page = parsePageParams(params, DEFAULT_PAGE_SIZE)
  const search = firstParam(params.q)?.trim()
  // Defaults to the review queue, because that is the reason to open this page.
  const verification =
    enumParam(params.verification, ["pending", "approved", "rejected"] as const) ??
    "pending"
  const type = enumParam(params.type, [
    "drivers_license_front",
    "drivers_license_back",
    "insurance",
    "business_license",
    "identification",
    "additional_driver_license",
    "other",
  ] as const)

  let query = admin
    .from("customer_documents")
    .select(
      "id, document_type, status, verification_status, expiration_date, rejection_reason, original_filename, version, created_at, customer_id, reservation_id, rental_id, customers(id, first_name, last_name, company_name, email), reservations(id, reservation_number), rentals(id, rental_number)",
      { count: "exact" }
    )
    .is("deleted_at", null)
    .neq("status", "replaced")

  query = query.eq("verification_status", verification)
  if (type) query = query.eq("document_type", type)

  if (search) {
    const escaped = search.replace(/[%,()]/g, "")
    const { data: customerIds } = await admin
      .from("customers")
      .select("id")
      .or(
        `first_name.ilike.%${escaped}%,last_name.ilike.%${escaped}%,company_name.ilike.%${escaped}%,email.ilike.%${escaped}%`
      )
      .limit(50)

    const list = (customerIds ?? []).map((row) => row.id)
    // No matching customer means no matching documents — filter to nothing
    // rather than silently ignoring the search.
    query = query.in("customer_id", list.length > 0 ? list : [
      "00000000-0000-0000-0000-000000000000",
    ])
  }

  const [from, to] = pageRange(page)
  const { data, count, error } = await query
    .order("created_at", { ascending: verification === "pending" })
    .range(from, to)

  if (error) {
    return (
      <EmptyState
        title="We couldn't load documents."
        description="Refresh the page or try again in a moment."
      />
    )
  }

  const rows = data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <SearchInput placeholder="Customer name or email…" />
        <FilterSelect
          paramName="verification"
          label="Review state"
          allLabel="Awaiting review"
          options={[
            { value: "pending", label: "Awaiting review" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
        <FilterSelect
          paramName="type"
          label="Type"
          allLabel="All types"
          options={[
            { value: "drivers_license_front", label: "Licence (front)" },
            { value: "drivers_license_back", label: "Licence (back)" },
            { value: "insurance", label: "Insurance" },
            { value: "business_license", label: "Business licence" },
            { value: "identification", label: "Identification" },
            { value: "other", label: "Other" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={
            verification === "pending"
              ? "No documents awaiting review."
              : "No documents match these filters."
          }
          description={
            verification === "pending"
              ? "Everything customers have sent has been dealt with."
              : "Try a different review state or type."
          }
        />
      ) : (
        <ul className="grid gap-3">
          {rows.map((doc) => {
            const customer = doc.customers as {
              id: string
              first_name: string | null
              last_name: string | null
              company_name: string | null
              email: string | null
            } | null
            const reservation = doc.reservations as {
              id: string
              reservation_number: string
            } | null
            const rental = doc.rentals as {
              id: string
              rental_number: string
            } | null

            return (
              <li key={doc.id} className="rounded-lg border bg-background p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {labelForType(doc.document_type)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {customer ? (
                        <Link
                          href={`/admin/customers/${customer.id}`}
                          className="hover:underline"
                        >
                          {customerDisplayName(customer)}
                        </Link>
                      ) : (
                        "Unknown customer"
                      )}
                      {customer?.email ? ` · ${customer.email}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Uploaded {formatDateTime(doc.created_at)} · version{" "}
                      {doc.version}
                      {doc.expiration_date
                        ? ` · expires ${formatDate(doc.expiration_date)}`
                        : " · no expiry recorded"}
                    </p>
                    {(reservation || rental) && (
                      <p className="mt-1 text-xs">
                        {reservation && (
                          <Link
                            href={`/admin/reservations/${reservation.id}`}
                            className="hover:underline"
                          >
                            {reservation.reservation_number}
                          </Link>
                        )}
                        {reservation && rental ? " · " : ""}
                        {rental && (
                          <Link
                            href={`/admin/rentals/${rental.id}`}
                            className="hover:underline"
                          >
                            {rental.rental_number}
                          </Link>
                        )}
                      </p>
                    )}
                    {doc.rejection_reason && (
                      <p className="mt-1 text-xs text-destructive">
                        Rejected: {doc.rejection_reason}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <DocumentStatusBadge
                      status={doc.status}
                      verificationStatus={doc.verification_status}
                      expirationDate={doc.expiration_date}
                    />
                    {/* Opens through a short-lived signed URL; the storage path
                        is never rendered into the page. */}
                    <DocumentPreviewButton documentId={doc.id} />
                  </div>
                </div>

                <DocumentReviewControls
                  documentId={doc.id}
                  canVerify={permissions.has("documents.verify")}
                  canReject={permissions.has("documents.reject")}
                  alreadyDecided={doc.verification_status !== "pending"}
                />
              </li>
            )
          })}
        </ul>
      )}

      <PaginationNav
        page={page.page}
        pageCount={totalPages(count ?? 0, page.pageSize)}
        searchParams={params}
        basePath="/admin/documents"
      />

      {rows.length > 0 && (
        <Button variant="outline" size="sm" asChild>
          <Link href="/admin/documents?verification=approved">
            View approved documents
          </Link>
        </Button>
      )}
    </div>
  )
}
