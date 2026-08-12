"use client"

import * as React from "react"
import { useActionState } from "react"
import { CalendarPlus, Ban } from "lucide-react"

import { formatDateTime, formatEnumLabel } from "@/lib/utils/format"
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
import { EmptyState } from "@/components/shared/empty-state"
import { StatusBadge } from "@/components/admin/status-badge"
import type { AvailabilityBlock } from "@/types/domain"

import type { TrailerFormState } from "@/app/admin/trailers/actions"

export function AvailabilityManager({
  blocks,
  addAction,
  cancelAction,
  canEdit,
}: {
  blocks: AvailabilityBlock[]
  addAction: (prev: TrailerFormState, formData: FormData) => Promise<TrailerFormState>
  cancelAction: (blockId: string) => Promise<void>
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
            <CardTitle className="text-base">Add availability block</CardTitle>
          </CardHeader>
          <CardContent>
            <form key={resetKey} action={formAction} className="grid gap-4">
              {state.error && (
                <Alert variant="destructive">
                  <AlertDescription>{state.error}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="grid gap-2">
                  <Label htmlFor="start_at">Start</Label>
                  <Input id="start_at" name="start_at" type="datetime-local" required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="end_at">End</Label>
                  <Input id="end_at" name="end_at" type="datetime-local" required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="block_type">Type</Label>
                  <Select name="block_type" defaultValue="internal_hold">
                    <SelectTrigger id="block_type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="internal_hold">Internal hold</SelectItem>
                      <SelectItem value="maintenance">Maintenance</SelectItem>
                      <SelectItem value="inspection">Inspection</SelectItem>
                      <SelectItem value="cleaning">Cleaning</SelectItem>
                      <SelectItem value="transportation">Transportation</SelectItem>
                      <SelectItem value="owner_hold">Owner hold</SelectItem>
                      <SelectItem value="unavailable">Unavailable</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="reason">Reason</Label>
                <Input id="reason" name="reason" placeholder="Why is the trailer blocked?" />
              </div>
              <Button type="submit" disabled={pending} className="justify-self-start">
                <CalendarPlus className="mr-1 size-4" aria-hidden />
                {pending ? "Adding…" : "Add block"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {blocks.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border bg-background">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left">
              <tr>
                <th className="p-3 font-medium">Type</th>
                <th className="p-3 font-medium">Start</th>
                <th className="p-3 font-medium">End</th>
                <th className="p-3 font-medium">Status</th>
                <th className="p-3 font-medium">Reason</th>
                {canEdit && <th className="p-3 font-medium sr-only">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y">
              {blocks.map((block) => (
                <tr key={block.id}>
                  <td className="p-3 font-medium">
                    {formatEnumLabel(block.block_type)}
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {formatDateTime(block.start_at)}
                  </td>
                  <td className="p-3 text-muted-foreground">
                    {formatDateTime(block.end_at)}
                  </td>
                  <td className="p-3">
                    <StatusBadge status={block.status} />
                  </td>
                  <td className="p-3 text-muted-foreground">{block.reason || "—"}</td>
                  {canEdit && (
                    <td className="p-3 text-right">
                      {block.status === "active" && (
                        <form action={cancelAction.bind(null, block.id)}>
                          <Button type="submit" variant="ghost" size="sm">
                            <Ban className="mr-1 size-4" aria-hidden />
                            Cancel
                          </Button>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No availability blocks."
          description="This trailer is open for its whole calendar."
        />
      )}
    </div>
  )
}
