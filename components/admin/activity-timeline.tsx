import { History } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatDateTime, formatEnumLabel } from "@/lib/utils/format"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/shared/empty-state"

export interface ActivityEntry {
  id: string
  activity_type: string
  description: string
  created_at: string
  /** Resolved display name for the acting user, when known. */
  actorName?: string | null
  metadata?: Record<string, unknown> | null
}

/**
 * Human-readable activity timeline, shared by the customer, lead, quote and
 * trailer detail pages.
 *
 * Metadata is deliberately secondary — collapsed behind a disclosure — so the
 * readable description stays the thing operators scan.
 */
export function ActivityTimeline({
  entries,
  emptyTitle = "No activity recorded yet.",
  emptyDescription,
  className,
}: {
  entries: ActivityEntry[]
  emptyTitle?: string
  emptyDescription?: string
  className?: string
}) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={History}
        title={emptyTitle}
        description={emptyDescription}
        className={className}
      />
    )
  }

  return (
    <ol className={cn("space-y-4", className)}>
      {entries.map((entry) => {
        const hasMetadata =
          entry.metadata && Object.keys(entry.metadata).length > 0

        return (
          <li key={entry.id} className="flex gap-3">
            <div
              className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-500"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm">{entry.description}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <Badge variant="outline" className="font-normal">
                  {formatEnumLabel(entry.activity_type)}
                </Badge>
                <time dateTime={entry.created_at}>
                  {formatDateTime(entry.created_at)}
                </time>
                {entry.actorName && <span>· {entry.actorName}</span>}
              </p>
              {hasMetadata && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                    Details
                  </summary>
                  <pre className="mt-1 overflow-x-auto rounded-md bg-muted p-2 text-xs">
                    {JSON.stringify(entry.metadata, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
