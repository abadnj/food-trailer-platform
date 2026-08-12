"use client"

import * as React from "react"
import { useActionState } from "react"
import { Plus, Trash2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { EmptyState } from "@/components/shared/empty-state"
import type { TrailerEquipment } from "@/types/domain"

import type { TrailerFormState } from "@/app/admin/trailers/actions"

export function EquipmentManager({
  equipment,
  addAction,
  removeAction,
  canEdit,
}: {
  equipment: TrailerEquipment[]
  addAction: (prev: TrailerFormState, formData: FormData) => Promise<TrailerFormState>
  removeAction: (equipmentId: string) => Promise<void>
  canEdit: boolean
}) {
  const [state, formAction, pending] = useActionState<TrailerFormState, FormData>(
    addAction,
    {}
  )

  // Remounting the form on success clears the inputs.
  const [seenState, setSeenState] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seenState) {
    setSeenState(state)
    if (state.success) setResetKey((key) => key + 1)
  }

  return (
    <div className="grid gap-6">
      {canEdit && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add equipment</CardTitle>
          </CardHeader>
          <CardContent>
            <form key={resetKey} action={formAction} className="grid gap-4">
              {state.error && (
                <Alert variant="destructive">
                  <AlertDescription>{state.error}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="grid gap-2">
                  <Label htmlFor="eq-name">Name *</Label>
                  <Input id="eq-name" name="name" required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="eq-manufacturer">Manufacturer</Label>
                  <Input id="eq-manufacturer" name="manufacturer" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="eq-model">Model</Label>
                  <Input id="eq-model" name="model" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="eq-quantity">Quantity</Label>
                  <Input
                    id="eq-quantity"
                    name="quantity"
                    type="number"
                    min={1}
                    defaultValue={1}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="eq-serial">Serial number</Label>
                  <Input id="eq-serial" name="serial_number" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="eq-notes">Notes</Label>
                  <Input id="eq-notes" name="notes" />
                </div>
              </div>
              <Button type="submit" disabled={pending} className="justify-self-start">
                <Plus className="mr-1 size-4" aria-hidden />
                {pending ? "Adding…" : "Add equipment"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {equipment.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border bg-background">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left">
              <tr>
                <th className="p-3 font-medium">Item</th>
                <th className="p-3 font-medium">Make / model</th>
                <th className="p-3 font-medium">Serial</th>
                <th className="p-3 font-medium">Qty</th>
                {canEdit && <th className="p-3 font-medium sr-only">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {equipment.map((item) => (
                <tr key={item.id}>
                  <td className="p-3 font-medium">{item.name}</td>
                  <td className="p-3 text-muted-foreground">
                    {[item.manufacturer, item.model].filter(Boolean).join(" ") || "—"}
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {item.serial_number || "—"}
                  </td>
                  <td className="p-3">{item.quantity}</td>
                  {canEdit && (
                    <td className="p-3 text-right">
                      <form action={removeAction.bind(null, item.id)}>
                        <Button
                          type="submit"
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="size-4" aria-hidden />
                          <span className="sr-only">Remove {item.name}</span>
                        </Button>
                      </form>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No equipment recorded."
          description="Add the equipment installed in this trailer so it shows on the public page."
        />
      )}
    </div>
  )
}
