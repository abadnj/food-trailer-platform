import { CheckCircle2 } from "lucide-react"

import { labelForType } from "@/lib/documents/shared"
import type { CustomerDocument } from "@/lib/db/reservations"
import { formatDate } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { DocumentUpload } from "@/components/documents/document-upload"
import { DocumentPreviewButton } from "@/components/documents/document-preview-button"
import {
  DocumentMissingBadge,
  DocumentStatusBadge,
} from "@/components/documents/document-status-badge"

/**
 * The three documents a rental needs, with each one's current state.
 *
 * A document that is already approved and still valid is reused rather than
 * re-requested — asking a returning customer to re-upload a licence we already
 * hold and accepted is pure friction. Expired or rejected documents show the
 * upload form again, because those genuinely need replacing.
 */

export const REQUIRED_DOCUMENTS = [
  {
    type: "drivers_license_front",
    label: "Driver's licence — front",
    description: "A clear photo or scan of the front of your licence.",
    requiresExpiry: true,
  },
  {
    type: "drivers_license_back",
    label: "Driver's licence — back",
    description: "The reverse side of the same licence.",
    requiresExpiry: false,
  },
  {
    type: "insurance",
    label: "Insurance certificate",
    description:
      "Your certificate of insurance. It must be current for the whole rental period.",
    requiresExpiry: true,
  },
] as const

function isUsable(document: CustomerDocument, onDate: string): boolean {
  if (document.status === "replaced") return false
  if (document.verification_status !== "approved") return false
  if (document.status !== "approved") return false
  if (document.expiration_date && document.expiration_date < onDate) return false
  return true
}

export function DocumentRequirements({
  documents,
  rentalStartDate,
  reservationId,
}: {
  documents: CustomerDocument[]
  /** Expiry is judged against the rental start, not today. */
  rentalStartDate: string
  reservationId?: string
}) {
  const onDate = rentalStartDate.slice(0, 10)

  return (
    <div className="space-y-4">
      {REQUIRED_DOCUMENTS.map((requirement) => {
        // Newest first from the query, so the first match is the live one.
        const existing = documents.find(
          (doc) => doc.document_type === requirement.type && doc.status !== "replaced"
        )
        const usable = existing ? isUsable(existing, onDate) : false

        return (
          <div key={requirement.type} className="rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-medium">{requirement.label}</h3>
                {existing?.expiration_date && (
                  <p className="text-xs text-muted-foreground">
                    Expires {formatDate(existing.expiration_date)}
                  </p>
                )}
              </div>
              {existing ? (
                <DocumentStatusBadge
                  status={existing.status}
                  verificationStatus={existing.verification_status}
                  expirationDate={existing.expiration_date}
                />
              ) : (
                <DocumentMissingBadge />
              )}
            </div>

            {usable && existing ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <p className="inline-flex items-center gap-1.5 text-sm text-emerald-700">
                  <CheckCircle2 className="size-4" aria-hidden />
                  On file and valid — nothing to do.
                </p>
                <DocumentPreviewButton documentId={existing.id} />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {existing?.verification_status === "rejected" &&
                  existing.rejection_reason && (
                    <Alert variant="destructive">
                      <AlertDescription>
                        <span className="font-medium">
                          We couldn&apos;t accept this document:
                        </span>{" "}
                        {existing.rejection_reason}
                      </AlertDescription>
                    </Alert>
                  )}

                {existing?.expiration_date &&
                  existing.expiration_date < onDate && (
                    <Alert variant="destructive">
                      <AlertDescription>
                        This document expires before your rental starts. Please
                        upload a current one.
                      </AlertDescription>
                    </Alert>
                  )}

                {existing?.verification_status === "pending" && (
                  <Alert>
                    <AlertDescription>
                      Uploaded and waiting for us to review it. You can replace
                      it below if you sent the wrong file.
                    </AlertDescription>
                  </Alert>
                )}

                <DocumentUpload
                  documentType={requirement.type}
                  label={
                    existing ? `Replace ${labelForType(requirement.type)}` : "Choose file"
                  }
                  description={existing ? undefined : requirement.description}
                  requiresExpiry={requirement.requiresExpiry}
                  reservationId={reservationId}
                />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
