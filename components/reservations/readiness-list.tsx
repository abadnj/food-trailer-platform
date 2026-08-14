import { AlertCircle, CheckCircle2, Clock, XCircle } from "lucide-react"

import type { ReadinessState } from "@/lib/db/reservations"

/**
 * Booking readiness, shown item by item.
 *
 * Deliberately never renders a single "ready" tick without the underlying
 * reasons: a customer who sees only "not ready" cannot tell whether to upload a
 * licence or wait for us. Each row names what is outstanding and who owns it.
 */

const LABELS: Record<string, string> = {
  approved: "Approved",
  satisfied: "Complete",
  complete: "Complete",
  pending: "Pending",
  pending_review: "Under review",
  missing: "Not provided",
  rejected: "Rejected",
  expired: "Expired",
  incomplete: "Incomplete",
  forfeited: "Forfeited",
}

function toneFor(state: string): "ok" | "waiting" | "bad" {
  if (state === "approved" || state === "satisfied" || state === "complete") {
    return "ok"
  }
  if (state === "rejected" || state === "expired" || state === "forfeited") {
    return "bad"
  }
  return "waiting"
}

function Row({ label, state }: { label: string; state: string }) {
  const tone = toneFor(state)
  const Icon =
    tone === "ok" ? CheckCircle2 : tone === "bad" ? XCircle : Clock

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={
          tone === "ok"
            ? "flex items-center gap-1.5 font-medium text-emerald-600"
            : tone === "bad"
              ? "flex items-center gap-1.5 font-medium text-destructive"
              : "flex items-center gap-1.5 font-medium text-amber-600"
        }
      >
        <Icon className="size-4" aria-hidden />
        {LABELS[state] ?? state}
      </dd>
    </div>
  )
}

export function ReadinessList({
  readiness,
  showOverall = true,
}: {
  readiness: ReadinessState | null
  showOverall?: boolean
}) {
  if (!readiness) {
    return (
      <div className="rounded-lg border bg-background px-4 py-3 text-sm text-muted-foreground">
        Readiness is shown once your reservation is linked to your account.
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-background">
      <div className="border-b px-4 py-3">
        <h3 className="text-sm font-semibold">Booking readiness</h3>
      </div>
      <dl className="divide-y">
        <Row label="Your details" state={readiness.customer_details} />
        {readiness.documents_required && (
          <>
            <Row label="Driver's licence" state={readiness.drivers_license} />
            <Row label="Insurance" state={readiness.insurance} />
          </>
        )}
        <Row label="Security deposit" state={readiness.deposit} />
        <Row label="Approval" state={readiness.approval} />
      </dl>

      {showOverall && (
        <div className="flex items-start gap-2 border-t px-4 py-3 text-sm">
          {readiness.ready_for_release ? (
            <>
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-emerald-600"
                aria-hidden
              />
              <p>
                <span className="font-semibold">Ready for release.</span>{" "}
                Everything we need is in place.
              </p>
            </>
          ) : (
            <>
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-amber-600"
                aria-hidden
              />
              <p>
                <span className="font-semibold">Not ready yet.</span> The items
                above still need to be completed before the trailer can be
                released.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
