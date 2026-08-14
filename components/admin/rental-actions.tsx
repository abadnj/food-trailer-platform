"use client"

import { useActionState } from "react"

import {
  approveRental,
  extendRental,
  recordDepositStatus,
  updateRentalStatus,
  type AdminRentalState,
} from "@/app/admin/rentals/actions"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

/**
 * Rental operations.
 *
 * The status control only offers moves the transition table permits from the
 * current state — an arbitrary dropdown of every status would invite illegal
 * moves that the server would then have to refuse. The server validates the
 * transition again regardless of what this renders.
 */
export function RentalActions({
  rentalId,
  status,
  approvalStatus,
  depositStatus,
  scheduledEndAt,
  allowedTransitions,
  reasonRequiredFor,
  can,
}: {
  rentalId: string
  status: string
  approvalStatus: string
  depositStatus: string
  scheduledEndAt: string
  allowedTransitions: string[]
  reasonRequiredFor: string[]
  can: {
    edit: boolean
    approve: boolean
    extend: boolean
    deposits: boolean
  }
}) {
  const [statusState, statusAction, savingStatus] = useActionState<
    AdminRentalState,
    FormData
  >(updateRentalStatus, {})
  const [approveState, approveAction, approving] = useActionState<
    AdminRentalState,
    FormData
  >(approveRental, {})
  const [depositState, depositAction, savingDeposit] = useActionState<
    AdminRentalState,
    FormData
  >(recordDepositStatus, {})
  const [extendState, extendAction, extending] = useActionState<
    AdminRentalState,
    FormData
  >(extendRental, {})

  const messages = [statusState, approveState, depositState, extendState]
  const minEndDate = scheduledEndAt.slice(0, 10)

  return (
    <div className="space-y-4">
      {messages.map((state, index) =>
        state.error ? (
          <Alert variant="destructive" key={`e-${index}`}>
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : state.success ? (
          <Alert key={`s-${index}`}>
            <AlertDescription>{state.success}</AlertDescription>
          </Alert>
        ) : null
      )}

      {can.approve && approvalStatus !== "approved" && (
        <form action={approveAction}>
          <input type="hidden" name="rental_id" value={rentalId} />
          <Button type="submit" className="w-full" disabled={approving}>
            {approving ? "Approving…" : "Approve rental"}
          </Button>
        </form>
      )}

      {can.edit && allowedTransitions.length > 0 && (
        <form action={statusAction} className="space-y-2 rounded-md border p-3">
          <input type="hidden" name="rental_id" value={rentalId} />
          <Label htmlFor="rental-status" className="text-xs">
            Move to
          </Label>
          <Select name="status">
            <SelectTrigger id="rental-status">
              <SelectValue placeholder="Choose the next step" />
            </SelectTrigger>
            <SelectContent>
              {allowedTransitions.map((value) => (
                <SelectItem key={value} value={value}>
                  {value.replace(/_/g, " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Only the steps allowed from {status.replace(/_/g, " ")} are listed.
          </p>
          {reasonRequiredFor.length > 0 && (
            <>
              <Label htmlFor="rental-status-reason" className="text-xs">
                Reason — required for {reasonRequiredFor.join(" and ")}
              </Label>
              <Textarea id="rental-status-reason" name="reason" rows={2} />
            </>
          )}
          <Button type="submit" size="sm" disabled={savingStatus}>
            {savingStatus ? "Saving…" : "Update status"}
          </Button>
        </form>
      )}

      {can.extend && status !== "completed" && status !== "cancelled" && (
        <details className="rounded-md border p-3">
          <summary className="cursor-pointer text-sm font-medium">
            Extend this rental
          </summary>
          <form action={extendAction} className="mt-3 space-y-2">
            <input type="hidden" name="rental_id" value={rentalId} />
            <div className="grid gap-2">
              <Label htmlFor="new-end-date" className="text-xs">
                New return date
              </Label>
              <Input
                id="new-end-date"
                name="new_end_date"
                type="date"
                min={minEndDate}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="extend-amount" className="text-xs">
                Additional charge
              </Label>
              <Input
                id="extend-amount"
                name="amount"
                type="number"
                min={0}
                step="0.01"
                defaultValue={0}
              />
            </div>
            <Label htmlFor="extend-rental-reason" className="text-xs">
              Reason
            </Label>
            <Textarea id="extend-rental-reason" name="reason" rows={2} />
            <p className="text-xs text-muted-foreground">
              We check the trailer is free for the extra days before extending.
            </p>
            <Button type="submit" size="sm" disabled={extending}>
              {extending ? "Checking…" : "Extend rental"}
            </Button>
          </form>
        </details>
      )}

      {can.deposits && (
        <details className="rounded-md border p-3">
          <summary className="cursor-pointer text-sm font-medium">
            Record deposit state
          </summary>
          <form action={depositAction} className="mt-3 space-y-2">
            <input type="hidden" name="rental_id" value={rentalId} />
            <Label htmlFor="deposit-status" className="text-xs">
              Deposit is now
            </Label>
            <Select name="deposit_status" defaultValue={depositStatus}>
              <SelectTrigger id="deposit-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="not_required">Not required</SelectItem>
                <SelectItem value="required">Required</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="authorized">Authorized</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="partially_refunded">
                  Partially refunded
                </SelectItem>
                <SelectItem value="refunded">Refunded</SelectItem>
                <SelectItem value="forfeited">Forfeited</SelectItem>
              </SelectContent>
            </Select>
            <Label htmlFor="deposit-note" className="text-xs">
              Note (recorded in the audit log)
            </Label>
            <Textarea id="deposit-note" name="note" rows={2} />
            <p className="text-xs text-muted-foreground">
              Payments aren&apos;t processed in the app yet, so this records what
              happened offline.
            </p>
            <Button type="submit" size="sm" disabled={savingDeposit}>
              {savingDeposit ? "Saving…" : "Record deposit"}
            </Button>
          </form>
        </details>
      )}

      {!can.edit && !can.approve && !can.extend && !can.deposits && (
        <p className="text-sm text-muted-foreground">
          You have view access to this rental. Changes require additional
          permissions.
        </p>
      )}
    </div>
  )
}
