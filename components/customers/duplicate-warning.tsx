import Link from "next/link"
import { TriangleAlert } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/admin/status-badge"

export interface DuplicateCandidate {
  id: string
  name: string
  email: string | null
  phone: string | null
  status: string
  matchedOn: ("email" | "phone")[]
}

function describeMatch(matchedOn: ("email" | "phone")[]): string {
  if (matchedOn.length === 2) return "Same email and phone"
  if (matchedOn[0] === "email") return "Same email"
  if (matchedOn[0] === "phone") return "Same phone"
  return "Similar details"
}

/**
 * Shown when a new customer looks like one that already exists. The admin has
 * to either open the existing record or deliberately confirm before a second
 * record is written.
 */
export function DuplicateWarning({
  duplicates,
  onConfirm,
  pending,
}: {
  duplicates: DuplicateCandidate[]
  /** Submits the same form again with the duplicate acknowledged. */
  onConfirm: () => void
  pending?: boolean
}) {
  return (
    <Alert variant="destructive">
      <TriangleAlert className="size-4" aria-hidden />
      <AlertTitle>
        {duplicates.length === 1
          ? "This may already be an existing customer"
          : `Found ${duplicates.length} possible existing customers`}
      </AlertTitle>
      <AlertDescription>
        <div className="w-full space-y-3">
          <p>
            Check whether one of these is the same person or business before
            creating a new record.
          </p>

          <ul className="w-full divide-y rounded-md border bg-background">
            {duplicates.map((candidate) => (
              <li
                key={candidate.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                    {candidate.name}
                    <StatusBadge status={candidate.status} />
                    <Badge variant="outline" className="font-normal">
                      {describeMatch(candidate.matchedOn)}
                    </Badge>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {[candidate.email, candidate.phone]
                      .filter(Boolean)
                      .join(" · ") || "No contact details"}
                  </p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/admin/customers/${candidate.id}`}>
                    Open record
                  </Link>
                </Button>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onConfirm}
              disabled={pending}
            >
              {pending ? "Creating…" : "Create anyway — this is different"}
            </Button>
          </div>
          <p className="text-xs">
            Creating anyway is recorded in the audit log.
          </p>
        </div>
      </AlertDescription>
    </Alert>
  )
}
