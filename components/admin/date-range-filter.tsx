"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * URL-driven date range filter. Writes `from`/`to` (or custom param names) so
 * filtering stays server-side and the view is shareable.
 */
export function DateRangeFilter({
  fromParam = "from",
  toParam = "to",
  label = "Date range",
}: {
  fromParam?: string
  toParam?: string
  label?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const set = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    params.delete("page")
    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const from = searchParams.get(fromParam) ?? ""
  const to = searchParams.get(toParam) ?? ""

  return (
    <fieldset className="flex items-end gap-2">
      <legend className="sr-only">{label}</legend>
      <div className="grid gap-1.5">
        <Label
          htmlFor={`filter-${fromParam}`}
          className="text-xs font-normal text-muted-foreground"
        >
          From
        </Label>
        <Input
          id={`filter-${fromParam}`}
          type="date"
          value={from}
          max={to || undefined}
          onChange={(event) => set(fromParam, event.target.value)}
          className="w-[150px]"
        />
      </div>
      <div className="grid gap-1.5">
        <Label
          htmlFor={`filter-${toParam}`}
          className="text-xs font-normal text-muted-foreground"
        >
          To
        </Label>
        <Input
          id={`filter-${toParam}`}
          type="date"
          value={to}
          min={from || undefined}
          onChange={(event) => set(toParam, event.target.value)}
          className="w-[150px]"
        />
      </div>
    </fieldset>
  )
}
