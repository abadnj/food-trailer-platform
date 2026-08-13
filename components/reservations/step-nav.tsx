"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Progress through the reservation flow.
 *
 * Steps already completed are linkable so a customer can go back and change an
 * answer; steps ahead are not, because reaching them out of order would skip the
 * server-side work each one performs. This is navigation convenience only — each
 * step re-checks its own preconditions on the server.
 */

const STEPS = [
  { key: "delivery", label: "Delivery" },
  { key: "customer", label: "Your details" },
  { key: "documents", label: "Documents" },
  { key: "review", label: "Review" },
] as const

export function ReserveStepNav({
  slug,
  completedSteps,
  hasCustomer,
}: {
  slug: string
  completedSteps: string[]
  hasCustomer: boolean
}) {
  const pathname = usePathname()
  const current = STEPS.find((step) => pathname.endsWith(`/${step.key}`))?.key

  return (
    <nav aria-label="Reservation progress">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-3 text-sm">
        {STEPS.map((step, index) => {
          const done = completedSteps.includes(step.key)
          const isCurrent = current === step.key
          // Documents and review both need an account behind them.
          const needsAccount = step.key === "documents" || step.key === "review"
          const reachable = done || isCurrent || (!needsAccount && hasCustomer)

          const content = (
            <span
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5",
                isCurrent && "border-foreground bg-foreground text-background",
                !isCurrent && done && "border-emerald-600/40 text-emerald-700",
                !isCurrent && !done && "text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-xs font-semibold",
                  isCurrent && "bg-background/20",
                  !isCurrent && done && "bg-emerald-600/10",
                  !isCurrent && !done && "bg-muted"
                )}
                aria-hidden
              >
                {done && !isCurrent ? (
                  <Check className="size-3" />
                ) : (
                  index + 1
                )}
              </span>
              {step.label}
            </span>
          )

          return (
            <li key={step.key} className="flex items-center gap-2">
              {reachable && !isCurrent ? (
                <Link
                  href={`/reserve/${slug}/${step.key}`}
                  aria-current={undefined}
                >
                  {content}
                </Link>
              ) : (
                <span aria-current={isCurrent ? "step" : undefined}>
                  {content}
                </span>
              )}
              {index < STEPS.length - 1 && (
                <span className="hidden text-muted-foreground sm:inline" aria-hidden>
                  →
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
