import { FileText } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * Marks copy that stands in for company policy we haven't been given.
 *
 * Keeping these visually distinct means the business can find and replace
 * every placeholder before launch, and nobody mistakes drafted wording for an
 * approved requirement in the meantime.
 */
export function PolicyNotice({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <aside
      className={cn(
        "rounded-lg border border-dashed border-amber-300 bg-amber-50/70 p-4 text-sm text-amber-900",
        className
      )}
    >
      <p className="flex items-center gap-2 font-semibold">
        <FileText className="size-4 shrink-0" aria-hidden />
        Placeholder policy text
      </p>
      <div className="mt-1.5 leading-relaxed">{children}</div>
    </aside>
  )
}
