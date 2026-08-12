"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { Search } from "lucide-react"

import { Input } from "@/components/ui/input"

/**
 * URL-driven search box. Debounces input, resets pagination, and keeps the
 * query shareable/bookmarkable so filtering stays server-side.
 */
export function SearchInput({
  placeholder = "Search…",
  paramName = "q",
}: {
  placeholder?: string
  paramName?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [value, setValue] = React.useState(searchParams.get(paramName) ?? "")

  const currentValue = searchParams.get(paramName) ?? ""

  React.useEffect(() => {
    const timeout = setTimeout(() => {
      if (value === currentValue) return
      const params = new URLSearchParams(searchParams.toString())
      if (value) params.set(paramName, value)
      else params.delete(paramName)
      params.delete("page")
      router.push(`${pathname}?${params.toString()}`)
    }, 350)

    return () => clearTimeout(timeout)
  }, [value, currentValue, paramName, pathname, router, searchParams])

  return (
    <div className="relative w-full sm:max-w-xs">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pl-9"
      />
    </div>
  )
}
