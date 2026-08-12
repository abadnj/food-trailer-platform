"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface SortOption {
  value: string
  label: string
}

/**
 * URL-driven sort control for admin list pages, so ordering happens in the
 * database and the sorted view stays shareable.
 */
export function SortSelect({
  options,
  defaultValue,
  label = "Sort",
}: {
  options: SortOption[]
  defaultValue: string
  label?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  return (
    <Select
      value={searchParams.get("sort") ?? defaultValue}
      onValueChange={(value) => {
        const params = new URLSearchParams(searchParams.toString())
        if (value === defaultValue) params.delete("sort")
        else params.set("sort", value)
        params.delete("page")
        const query = params.toString()
        router.push(query ? `${pathname}?${query}` : pathname)
      }}
    >
      <SelectTrigger className="w-full sm:w-[190px]" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
