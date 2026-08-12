"use client"

import * as React from "react"
import { useActionState } from "react"
import { Lock, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react"

import { formatCurrency, formatEnumLabel } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { EmptyState } from "@/components/shared/empty-state"

import type { QuoteItemState } from "@/app/admin/quotes/item-actions"

const ITEM_TYPES = [
  "rental",
  "sale",
  "fee",
  "delivery",
  "equipment",
  "discount",
  "custom_build",
  "other",
] as const

export interface QuoteItemRow {
  id: string
  item_type: string
  description: string
  quantity: number
  unit_price: number
  discount: number
  tax: number
  total: number
  sort_order: number
}

function ItemFields({ item }: { item?: QuoteItemRow }) {
  const key = item?.id ?? "new"
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
        <div className="grid gap-2">
          <Label htmlFor={`item_type-${key}`}>Type</Label>
          <Select name="item_type" defaultValue={item?.item_type ?? "fee"}>
            <SelectTrigger id={`item_type-${key}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ITEM_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {formatEnumLabel(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`description-${key}`}>Description *</Label>
          <Input
            id={`description-${key}`}
            name="description"
            defaultValue={item?.description ?? ""}
            required
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="grid gap-2">
          <Label htmlFor={`quantity-${key}`}>Quantity</Label>
          <Input
            id={`quantity-${key}`}
            name="quantity"
            type="number"
            step="0.01"
            min="0.01"
            defaultValue={item ? Number(item.quantity) : 1}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`unit_price-${key}`}>Unit price</Label>
          <Input
            id={`unit_price-${key}`}
            name="unit_price"
            type="number"
            step="0.01"
            min="0"
            defaultValue={item ? Number(item.unit_price) : 0}
            required
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`discount-${key}`}>Discount</Label>
          <Input
            id={`discount-${key}`}
            name="discount"
            type="number"
            step="0.01"
            min="0"
            defaultValue={item ? Number(item.discount) : 0}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`tax-${key}`}>Tax</Label>
          <Input
            id={`tax-${key}`}
            name="tax"
            type="number"
            step="0.01"
            min="0"
            defaultValue={item ? Number(item.tax) : 0}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        The line total and the quote total are calculated on the server from
        these values.
      </p>
    </>
  )
}

function AddItemForm({
  action,
}: {
  action: (prev: QuoteItemState, formData: FormData) => Promise<QuoteItemState>
}) {
  const [open, setOpen] = React.useState(false)
  const [state, formAction, pending] = useActionState<QuoteItemState, FormData>(
    action,
    {}
  )

  const [seen, setSeen] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seen) {
    setSeen(state)
    if (state.success) {
      setOpen(false)
      setResetKey((key) => key + 1)
    }
  }

  if (!open) {
    return (
      <div className="grid gap-3">
        {state.error && (
          <Alert variant="destructive">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="justify-self-start"
        >
          <Plus className="mr-1 size-4" aria-hidden />
          Add line item
        </Button>
      </div>
    )
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">New line item</CardTitle>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOpen(false)}
          aria-label="Close line item form"
        >
          <X className="size-4" aria-hidden />
        </Button>
      </CardHeader>
      <CardContent>
        <form key={resetKey} action={formAction} className="grid gap-4">
          {state.error && (
            <Alert variant="destructive">
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}
          <ItemFields />
          <Button type="submit" disabled={pending} className="justify-self-start">
            {pending ? "Saving…" : "Add line item"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function EditItemForm({
  item,
  action,
  onDone,
}: {
  item: QuoteItemRow
  action: (prev: QuoteItemState, formData: FormData) => Promise<QuoteItemState>
  onDone: () => void
}) {
  const [state, formAction, pending] = useActionState<QuoteItemState, FormData>(
    action,
    {}
  )

  const [seen, setSeen] = React.useState(state)
  if (state !== seen) {
    setSeen(state)
    if (state.success) onDone()
  }

  return (
    <form action={formAction} className="grid gap-4 border-t bg-muted/30 p-4">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <ItemFields item={item} />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save line item"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

export function QuoteItemEditor({
  items,
  locked,
  lockReason,
  addAction,
  updateAction,
  removeAction,
  recalculateAction,
  canEdit,
}: {
  items: QuoteItemRow[]
  /** True when the quote's status makes its commercial terms read-only. */
  locked: boolean
  lockReason?: string
  addAction: (prev: QuoteItemState, formData: FormData) => Promise<QuoteItemState>
  updateAction: (
    itemId: string
  ) => (prev: QuoteItemState, formData: FormData) => Promise<QuoteItemState>
  removeAction: (itemId: string) => () => Promise<void>
  recalculateAction: () => Promise<void>
  canEdit: boolean
}) {
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const editable = canEdit && !locked
  const ordered = [...items].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div className="grid gap-4">
      {locked && canEdit && (
        <Alert>
          <Lock className="size-4" aria-hidden />
          <AlertDescription>
            {lockReason ??
              "This quote's line items are locked at its current status."}
          </AlertDescription>
        </Alert>
      )}

      {ordered.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border bg-background">
          <table className="w-full text-sm">
            <caption className="sr-only">Quote line items</caption>
            <thead className="bg-muted/60 text-left">
              <tr>
                <th scope="col" className="p-3 font-medium">Description</th>
                <th scope="col" className="p-3 font-medium">Type</th>
                <th scope="col" className="p-3 text-right font-medium">Qty</th>
                <th scope="col" className="p-3 text-right font-medium">Unit</th>
                <th scope="col" className="p-3 text-right font-medium">Disc.</th>
                <th scope="col" className="p-3 text-right font-medium">Tax</th>
                <th scope="col" className="p-3 text-right font-medium">Total</th>
                {editable && (
                  <th scope="col" className="p-3 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y">
              {ordered.map((item) => (
                <React.Fragment key={item.id}>
                  <tr>
                    <th scope="row" className="p-3 text-left font-medium">
                      {item.description}
                    </th>
                    <td className="p-3 text-muted-foreground">
                      {formatEnumLabel(item.item_type)}
                    </td>
                    <td className="p-3 text-right">{Number(item.quantity)}</td>
                    <td className="p-3 text-right">
                      {formatCurrency(Number(item.unit_price))}
                    </td>
                    <td className="p-3 text-right">
                      {Number(item.discount) > 0
                        ? `−${formatCurrency(Number(item.discount))}`
                        : "—"}
                    </td>
                    <td className="p-3 text-right">
                      {Number(item.tax) > 0
                        ? formatCurrency(Number(item.tax))
                        : "—"}
                    </td>
                    <td className="p-3 text-right font-medium">
                      {formatCurrency(Number(item.total))}
                    </td>
                    {editable && (
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setEditingId(
                                editingId === item.id ? null : item.id
                              )
                            }
                            aria-label={`Edit ${item.description}`}
                          >
                            <Pencil className="size-3.5" aria-hidden />
                          </Button>
                          <ConfirmAction
                            action={removeAction(item.id)}
                            title="Remove this line item?"
                            description={`"${item.description}" will be removed and the quote total recalculated. This is recorded in the audit log.`}
                            confirmLabel="Remove line item"
                            destructive
                            variant="ghost"
                            className="text-red-600 hover:text-red-700"
                            triggerIcon={<Trash2 className="size-3.5" aria-hidden />}
                            srLabel={`Remove ${item.description}`}
                          />
                        </div>
                      </td>
                    )}
                  </tr>
                  {editingId === item.id && editable && (
                    <tr>
                      <td colSpan={8} className="p-0">
                        <EditItemForm
                          item={item}
                          action={updateAction(item.id)}
                          onDone={() => setEditingId(null)}
                        />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No line items yet."
          description={
            editable
              ? "Add the rental, fees or discounts that make up this quote."
              : "Custom builds and general enquiries are priced by hand."
          }
        />
      )}

      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          <AddItemForm action={addAction} />
          <ConfirmAction
            action={recalculateAction}
            title="Recalculate quote totals?"
            description="Totals will be re-derived from the current line items. Use this if the stored figures look out of step with the lines."
            confirmLabel="Recalculate"
            variant="ghost"
            triggerIcon={<RefreshCw className="mr-1 size-3.5" aria-hidden />}
            triggerLabel="Recalculate totals"
          />
        </div>
      )}
    </div>
  )
}
