"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const ANY = "__any"

/** URL-driven filter dropdown used across admin list pages. */
export function FilterSelect({
  paramName,
  label,
  allLabel,
  options,
  className = "w-full sm:w-[180px]",
}: {
  paramName: string
  label: string
  allLabel: string
  options: { value: string; label: string }[]
  className?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  return (
    <Select
      value={searchParams.get(paramName) ?? ANY}
      onValueChange={(value) => {
        const params = new URLSearchParams(searchParams.toString())
        if (value === ANY) params.delete(paramName)
        else params.set(paramName, value)
        params.delete("page")
        router.push(`${pathname}?${params.toString()}`)
      }}
    >
      <SelectTrigger className={className} aria-label={label}>
        <SelectValue placeholder={allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
