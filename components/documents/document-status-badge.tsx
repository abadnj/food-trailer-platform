import { Badge } from "@/components/ui/badge"

/**
 * One word for where a document stands, from the customer's point of view.
 *
 * Combines the upload status and the verification status, because on their own
 * neither answers "do I need to do something?". An expired document is called
 * expired even though it was once approved — otherwise a customer would see
 * "Approved" next to a licence that can no longer be used.
 */
export function DocumentStatusBadge({
  status,
  verificationStatus,
  expirationDate,
}: {
  status: string
  verificationStatus: string
  expirationDate?: string | null
}) {
  const expired =
    status === "expired" ||
    (expirationDate !== null &&
      expirationDate !== undefined &&
      expirationDate < new Date().toISOString().slice(0, 10))

  if (status === "replaced") {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        Replaced
      </Badge>
    )
  }

  if (expired) {
    return <Badge variant="destructive">Expired</Badge>
  }

  if (verificationStatus === "rejected" || status === "rejected") {
    return <Badge variant="destructive">Rejected</Badge>
  }

  if (verificationStatus === "approved" && status === "approved") {
    return (
      <Badge className="border-emerald-600/30 bg-emerald-600/10 text-emerald-700 hover:bg-emerald-600/10">
        Approved
      </Badge>
    )
  }

  if (status === "under_review" || verificationStatus === "pending") {
    return (
      <Badge className="border-amber-600/30 bg-amber-600/10 text-amber-700 hover:bg-amber-600/10">
        Under review
      </Badge>
    )
  }

  return <Badge variant="secondary">Uploaded</Badge>
}

/** Placeholder for a document type that has never been provided. */
export function DocumentMissingBadge() {
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Not uploaded
    </Badge>
  )
}
