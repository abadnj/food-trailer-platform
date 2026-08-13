import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { getAccessibleReservation } from "@/lib/reservations/access"
import { loadCustomerDocuments } from "@/lib/db/reservations"
import { Button } from "@/components/ui/button"
import { DocumentRequirements } from "@/components/documents/document-requirements"

export const metadata: Metadata = { title: "Documents" }

export default async function DocumentsStepPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const reservation = await getAccessibleReservation()
  if (!reservation) return null

  // Documents belong to a customer record, so this step cannot run before the
  // reservation is linked to one.
  if (!reservation.customer_id) {
    redirect(`/reserve/${slug}/customer`)
  }

  const documents = await loadCustomerDocuments(reservation.customer_id)

  return (
    <section>
      <h2 className="text-lg font-semibold">Documents</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        We need a driver&apos;s licence and proof of insurance before a trailer
        can leave our yard. Files are stored privately and only our team can view
        them.
      </p>

      <div className="mt-6">
        <DocumentRequirements
          documents={documents}
          rentalStartDate={reservation.start_at}
          reservationId={reservation.id}
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/reserve/${slug}/review`}>Continue to review</Link>
        </Button>
        <Button variant="ghost" asChild>
          <Link href={`/reserve/${slug}/customer`}>Back</Link>
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        You can submit your reservation before every document is approved —
        we&apos;ll review them and let you know.
      </p>
    </section>
  )
}
