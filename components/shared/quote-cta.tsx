import Link from "next/link"
import { Phone } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

/**
 * Closing call-to-action band. `tone="accent"` is the high-contrast version
 * used at the bottom of long pages; `tone="muted"` sits inside a page section.
 */
export function QuoteCTA({
  title = "Ready to get rolling?",
  description = "Tell us what you need and we'll get a quote back to you within one business day.",
  primaryLabel = "Request a Quote",
  primaryHref = "/quote",
  secondaryLabel,
  secondaryHref,
  phone,
  tone = "accent",
  className,
}: {
  title?: string
  description?: string
  primaryLabel?: string
  primaryHref?: string
  secondaryLabel?: string
  secondaryHref?: string
  phone?: string
  tone?: "accent" | "muted"
  className?: string
}) {
  const accent = tone === "accent"

  return (
    <section
      className={cn(accent ? "bg-orange-600 text-white" : "border-t bg-muted/40", className)}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 px-4 py-14 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          <p className={cn("mt-2 max-w-2xl", accent ? "text-orange-100" : "text-muted-foreground")}>
            {description}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" variant={accent ? "secondary" : "default"} asChild>
            <Link href={primaryHref}>{primaryLabel}</Link>
          </Button>
          {secondaryLabel && secondaryHref && (
            <Button
              size="lg"
              variant="outline"
              className={cn(
                accent &&
                  "border-orange-300 bg-transparent text-white hover:bg-orange-700 hover:text-white"
              )}
              asChild
            >
              <Link href={secondaryHref}>{secondaryLabel}</Link>
            </Button>
          )}
          {phone && (
            <Button
              size="lg"
              variant="outline"
              className={cn(
                accent &&
                  "border-orange-300 bg-transparent text-white hover:bg-orange-700 hover:text-white"
              )}
              asChild
            >
              <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`}>
                <Phone className="mr-1 size-4" aria-hidden />
                {phone}
              </a>
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
