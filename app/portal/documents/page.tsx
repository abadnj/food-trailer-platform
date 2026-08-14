import type { Metadata } from "next"
import Link from "next/link"

import { requirePortalCustomer } from "@/lib/db/portal"
import { loadCustomerDocuments } from "@/lib/db/reservations"
import { labelForType } from "@/lib/documents/shared"
import { formatDate, formatDateTime } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import { DocumentPreviewButton } from "@/components/documents/document-preview-button"
import { DocumentStatusBadge } from "@/components/documents/document-status-badge"
import {
  DocumentRequirements,
  REQUIRED_DOCUMENTS,
} from "@/components/documents/document-requirements"

export const metadata: Metadata = { title: "Your Documents" }

export default async function PortalDocumentsPage() {
  const { customerId } = await requirePortalCustomer()

  if (!customerId) {
    return (
      <>
        <Header />
        <EmptyState
          title="Nothing to upload yet."
          description="Once you start a reservation we'll ask for the documents we need."
          action={
            <Button asChild>
              <Link href="/rentals">Browse trailers</Link>
            </Button>
          }
        />
      </>
    )
  }

  const documents = await loadCustomerDocuments(customerId)
  const today = new Date().toISOString().slice(0, 10)

  const requiredTypes = REQUIRED_DOCUMENTS.map((r) => r.type) as string[]
  // Anything not in the required set, and every superseded version, is shown
  // separately as history rather than mixed into the live requirements.
  const others = documents.filter(
    (doc) => !requiredTypes.includes(doc.document_type)
  )
  const superseded = documents.filter((doc) => doc.status === "replaced")

  return (
    <>
      <Header />

      <Alert className="mb-6">
        <AlertDescription>
          Your documents are stored privately. Only our team can view them, and
          previews open through a short-lived secure link rather than a public
          address.
        </AlertDescription>
      </Alert>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Required for renting
        </h2>
        {/* Expiry is judged against today here, since this page is not tied to
            one particular rental's start date. */}
        <DocumentRequirements documents={documents} rentalStartDate={today} />
      </section>

      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Other documents
          </h2>
          <ul className="grid gap-3">
            {others.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background p-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">{labelForType(doc.document_type)}</p>
                  <p className="text-xs text-muted-foreground">
                    Uploaded {formatDateTime(doc.created_at)}
                    {doc.expiration_date
                      ? ` · expires ${formatDate(doc.expiration_date)}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <DocumentStatusBadge
                    status={doc.status}
                    verificationStatus={doc.verification_status}
                    expirationDate={doc.expiration_date}
                  />
                  <DocumentPreviewButton documentId={doc.id} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {superseded.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Previous versions
          </h2>
          <ul className="grid gap-2">
            {superseded.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed px-4 py-2.5 text-sm"
              >
                <span className="text-muted-foreground">
                  {labelForType(doc.document_type)} · version {doc.version} ·
                  uploaded {formatDate(doc.created_at)}
                </span>
                <DocumentStatusBadge
                  status={doc.status}
                  verificationStatus={doc.verification_status}
                  expirationDate={doc.expiration_date}
                />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">
            Replaced documents are kept for our records but are no longer used.
          </p>
        </section>
      )}
    </>
  )
}

function Header() {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight">Your documents</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Driver&apos;s licence and insurance, and anything else we hold for you.
      </p>
    </div>
  )
}
