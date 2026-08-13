"use client"

import { useActionState } from "react"
import { Check, X } from "lucide-react"

import { reviewCustomerDocument } from "@/lib/documents/actions"
import type { DocumentActionState } from "@/lib/documents/shared"
import { requestDocumentReplacement } from "@/app/admin/reservations/actions"
import type { AdminReservationState } from "@/app/admin/reservations/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/**
 * Approve, reject or request a replacement for one document.
 *
 * Approve and reject need different permissions (documents.verify vs
 * documents.reject), so a role that can only look at documents sees neither
 * control — and the server enforces the same split regardless of what is
 * rendered. Rejection requires a reason because the customer is shown it.
 */
export function DocumentReviewControls({
  documentId,
  canVerify,
  canReject,
  alreadyDecided,
}: {
  documentId: string
  canVerify: boolean
  canReject: boolean
  alreadyDecided: boolean
}) {
  const [reviewState, reviewAction, reviewing] = useActionState<
    DocumentActionState,
    FormData
  >(reviewCustomerDocument, {})
  const [replaceState, replaceAction, replacing] = useActionState<
    AdminReservationState,
    FormData
  >(requestDocumentReplacement, {})

  if (!canVerify && !canReject) return null

  return (
    <div className="mt-3 space-y-3 border-t pt-3">
      {reviewState.error && (
        <Alert variant="destructive">
          <AlertDescription>{reviewState.error}</AlertDescription>
        </Alert>
      )}
      {reviewState.success && (
        <Alert>
          <AlertDescription>{reviewState.success}</AlertDescription>
        </Alert>
      )}
      {replaceState.error && (
        <Alert variant="destructive">
          <AlertDescription>{replaceState.error}</AlertDescription>
        </Alert>
      )}
      {replaceState.success && (
        <Alert>
          <AlertDescription>{replaceState.success}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-start gap-2">
        {canVerify && (
          <form action={reviewAction}>
            <input type="hidden" name="document_id" value={documentId} />
            <input type="hidden" name="decision" value="approve" />
            <Button type="submit" size="sm" disabled={reviewing}>
              <Check className="mr-1 size-4" aria-hidden />
              {reviewing ? "Saving…" : alreadyDecided ? "Approve anyway" : "Approve"}
            </Button>
          </form>
        )}

        {canReject && (
          <details className="min-w-[240px] flex-1 rounded-md border p-2">
            <summary className="cursor-pointer text-sm">
              Reject or request a replacement
            </summary>
            <div className="mt-2 space-y-3">
              <form action={reviewAction} className="space-y-2">
                <input type="hidden" name="document_id" value={documentId} />
                <input type="hidden" name="decision" value="reject" />
                <Label htmlFor={`reject-${documentId}`} className="text-xs">
                  Reason (shown to the customer)
                </Label>
                <Textarea
                  id={`reject-${documentId}`}
                  name="reason"
                  rows={2}
                  required
                  placeholder="e.g. The photo is too blurry to read the expiry date."
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="destructive"
                  disabled={reviewing}
                >
                  <X className="mr-1 size-4" aria-hidden />
                  Reject
                </Button>
              </form>

              <form action={replaceAction} className="space-y-2 border-t pt-2">
                <input type="hidden" name="document_id" value={documentId} />
                <Label htmlFor={`replace-${documentId}`} className="text-xs">
                  Or ask for a replacement, with a note
                </Label>
                <Textarea
                  id={`replace-${documentId}`}
                  name="reason"
                  rows={2}
                  required
                  placeholder="e.g. Please send the back of the licence as well."
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="outline"
                  disabled={replacing}
                >
                  Request replacement
                </Button>
              </form>
            </div>
          </details>
        )}
      </div>
    </div>
  )
}
