"use client"

import { Eye } from "lucide-react"

import { formatDateTime, formatEnumLabel } from "@/lib/utils/format"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export interface AuditRecord {
  id: string
  action: string
  entity_type: string
  entity_id: string | null
  previous_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  ip_address: string | null
  user_agent: string | null
  created_at: string
  actorName: string
}

/** Keys that carry sensitive or noisy content and shouldn't be diffed inline. */
const HIDDEN_KEYS = new Set(["metadata"])

function changedKeys(record: AuditRecord): string[] {
  const before = record.previous_values ?? {}
  const after = record.new_values ?? {}
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])

  return [...keys]
    .filter((key) => !HIDDEN_KEYS.has(key))
    .filter(
      (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])
    )
    .sort()
}

/** Compact "3 fields changed" style summary for the table row. */
export function changeSummary(record: AuditRecord): string {
  const keys = changedKeys(record)
  if (keys.length === 0) {
    return record.new_values ? "Created" : "No field changes"
  }
  if (keys.length <= 3) {
    return keys.map((key) => key.replace(/_/g, " ")).join(", ")
  }
  return `${keys.length} fields changed`
}

function renderValue(value: unknown): string {
  if (value === null || value === undefined) return "—"
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

export function AuditDetailDialog({ record }: { record: AuditRecord }) {
  const keys = changedKeys(record)
  const before = record.previous_values ?? {}
  const after = record.new_values ?? {}

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Eye className="mr-1 size-3.5" aria-hidden />
          View
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{formatEnumLabel(record.action)}</DialogTitle>
          <DialogDescription>
            {formatEnumLabel(record.entity_type)}
            {record.entity_id ? ` · ${record.entity_id}` : ""} ·{" "}
            {formatDateTime(record.created_at)} · {record.actorName}
          </DialogDescription>
        </DialogHeader>

        {keys.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <caption className="sr-only">Field-level changes</caption>
              <thead className="bg-muted/60 text-left">
                <tr>
                  <th scope="col" className="p-2.5 font-medium">Field</th>
                  <th scope="col" className="p-2.5 font-medium">Before</th>
                  <th scope="col" className="p-2.5 font-medium">After</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {keys.map((key) => (
                  <tr key={key}>
                    <th scope="row" className="p-2.5 text-left font-medium">
                      {key.replace(/_/g, " ")}
                    </th>
                    <td className="max-w-[14rem] break-words p-2.5 text-muted-foreground">
                      {renderValue(before[key])}
                    </td>
                    <td className="max-w-[14rem] break-words p-2.5">
                      {renderValue(after[key])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            This entry records an event rather than a field change.
          </p>
        )}

        {(record.ip_address || record.user_agent) && (
          <div className="grid gap-1 border-t pt-3 text-xs text-muted-foreground">
            {record.ip_address && <p>IP address: {record.ip_address}</p>}
            {record.user_agent && (
              <p className="break-words">Client: {record.user_agent}</p>
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          <Badge variant="outline" className="mr-1.5 font-normal">
            Read-only
          </Badge>
          Audit entries cannot be edited or deleted from the admin application.
        </p>
      </DialogContent>
    </Dialog>
  )
}
