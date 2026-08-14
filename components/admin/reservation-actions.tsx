"use client"

import * as React from "react"
import { useActionState } from "react"
import { CheckCircle2, Clock, XCircle } from "lucide-react"

import {
  approveReservation,
  cancelReservation,
  convertReservation,
  extendReservationHold,
  rejectReservation,
  type AdminReservationState,
} from "@/app/admin/reservations/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

/**
 * Reservation operations, gated by permission on the server.
 *
 * The buttons rendered here follow the permissions the page resolved, but that is
 * presentation only — every action calls assertPermission again, so hiding a
 * button is never what stops an unauthorised write.
 *
 * Rejection, cancellation and an exceptional hold extension each require a
 * reason. The reason field is part of the form rather than an afterthought,
 * because the action refuses without it.
 */
export function ReservationActions({
  reservationId,
  status,
  approvalStatus,
  readyForRelease,
  can,
}: {
  reservationId: string
  status: string
  approvalStatus: string
  readyForRelease: boolean
  can: {
    approve: boolean
    cancel: boolean
    edit: boolean
    convert: boolean
  }
}) {
  const [approveState, approveAction, approving] = useActionState<
    AdminReservationState,
    FormData
  >(approveReservation, {})
  const [rejectState, rejectAction, rejecting] = useActionState<
    AdminReservationState,
    FormData
  >(rejectReservation, {})
  const [cancelState, cancelAction, cancelling] = useActionState<
    AdminReservationState,
    FormData
  >(cancelReservation, {})
  const [extendState, extendAction, extending] = useActionState<
    AdminReservationState,
    FormData
  >(extendReservationHold, {})
  const [convertState, convertAction, converting] = useActionState<
    AdminReservationState,
    FormData
  >(convertReservation, {})

  const closed = ["cancelled", "expired", "converted"].includes(status)
  const awaitingDecision = approvalStatus === "pending"
  const canConvertNow = status === "confirmed"

  const messages = [
    approveState,
    rejectState,
    cancelState,
    extendState,
    convertState,
  ]

  return (
    <div className="space-y-4">
      {messages.map((state, index) =>
        state.error ? (
          <Alert variant="destructive" key={`err-${index}`}>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : state.success ? (
          <Alert key={`ok-${index}`}>
            <AlertDescription>{state.success}</AlertDescription>
          </Alert>
        ) : null
      )}

      {closed ? (
        <p className="text-sm text-muted-foreground">
          This reservation is {status.replace(/_/g, " ")}. No further action is
          available.
        </p>
      ) : (
        <div className="space-y-4">
          {can.approve && awaitingDecision && (
            <div className="grid gap-3 sm:grid-cols-2">
              <form action={approveAction}>
                <input
                  type="hidden"
                  name="reservation_id"
                  value={reservationId}
                />
                <Button type="submit" className="w-full" disabled={approving}>
                  <CheckCircle2 className="mr-1 size-4" aria-hidden />
                  {approving ? "Approving…" : "Approve and confirm"}
                </Button>
              </form>

              <details className="rounded-md border p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Reject this reservation
                </summary>
                <form action={rejectAction} className="mt-3 space-y-2">
                  <input
                    type="hidden"
                    name="reservation_id"
                    value={reservationId}
                  />
                  <Label htmlFor="reject-reason" className="text-xs">
                    Reason (shared with the customer)
                  </Label>
                  <Textarea
                    id="reject-reason"
                    name="reason"
                    rows={2}
                    required
                    placeholder="Why can't we take this booking?"
                  />
                  <Button
                    type="submit"
                    variant="destructive"
                    size="sm"
                    disabled={rejecting}
                  >
                    <XCircle className="mr-1 size-4" aria-hidden />
                    {rejecting ? "Rejecting…" : "Reject"}
                  </Button>
                </form>
              </details>
            </div>
          )}

          {can.convert && canConvertNow && (
            <form action={convertAction}>
              <input
                type="hidden"
                name="reservation_id"
                value={reservationId}
              />
              <Button type="submit" className="w-full" disabled={converting}>
                {converting ? "Converting…" : "Convert to rental"}
              </Button>
              {!readyForRelease && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Readiness items are still outstanding. Converting creates the
                  rental — it does not release the trailer.
                </p>
              )}
            </form>
          )}

          {can.edit && status === "temporary_hold" && (
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                <Clock className="mr-1 inline size-4" aria-hidden />
                Extend this hold
              </summary>
              <form action={extendAction} className="mt-3 space-y-2">
                <input
                  type="hidden"
                  name="reservation_id"
                  value={reservationId}
                />
                <div className="grid gap-2 sm:max-w-[160px]">
                  <Label htmlFor="extend-minutes" className="text-xs">
                    Extra minutes
                  </Label>
                  <Input
                    id="extend-minutes"
                    name="minutes"
                    type="number"
                    min={5}
                    max={1440}
                    defaultValue={30}
                    required
                  />
                </div>
                <Label htmlFor="extend-reason" className="text-xs">
                  Reason (recorded in the audit log)
                </Label>
                <Textarea id="extend-reason" name="reason" rows={2} required />
                <Button type="submit" size="sm" disabled={extending}>
                  {extending ? "Extending…" : "Extend hold"}
                </Button>
              </form>
            </details>
          )}

          {can.cancel && (
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Cancel this reservation
              </summary>
              <form action={cancelAction} className="mt-3 space-y-2">
                <input
                  type="hidden"
                  name="reservation_id"
                  value={reservationId}
                />
                <Label htmlFor="cancel-reason" className="text-xs">
                  Reason (required)
                </Label>
                <Textarea id="cancel-reason" name="reason" rows={2} required />
                <p className="text-xs text-muted-foreground">
                  Cancelling releases the trailer for these dates immediately.
                </p>
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={cancelling}
                >
                  {cancelling ? "Cancelling…" : "Cancel reservation"}
                </Button>
              </form>
            </details>
          )}

          {!can.approve && !can.cancel && !can.edit && !can.convert && (
            <p className="text-sm text-muted-foreground">
              You have view access to this reservation. Changes require
              additional permissions.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
