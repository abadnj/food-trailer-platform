"use client"

import * as React from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const ANY = "__any"

export interface FilterCategory {
  id: string
  name: string
}

/**
 * Filter controls for the public catalog. Writes to the URL so filtering,
 * sorting and pagination all happen server-side and stay shareable.
 */
export function TrailerFilters({
  categories,
  mode,
}: {
  categories: FilterCategory[]
  mode: "rental" | "sale"
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const setParams = React.useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(updates)) {
        if (!value || value === ANY) params.delete(key)
        else params.set(key, value)
      }
      params.delete("page")
      router.push(`${pathname}?${params.toString()}`)
    },
    [pathname, router, searchParams]
  )

  const hasFilters = [
    "category",
    "min_price",
    "max_price",
    "min_length",
    "start",
    "end",
    "featured",
    "sort",
  ].some((key) => searchParams.get(key))

  return (
    <div className="space-y-6">
      <div className="grid gap-2">
        <Label htmlFor="filter-category">Category</Label>
        <Select
          value={searchParams.get("category") ?? ANY}
          onValueChange={(value) => setParams({ category: value })}
        >
          <SelectTrigger id="filter-category" className="w-full">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>All categories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {mode === "rental" && (
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Rental dates</legend>
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="filter-start" className="text-xs font-normal text-muted-foreground">
                Start
              </Label>
              <Input
                id="filter-start"
                type="date"
                defaultValue={searchParams.get("start") ?? ""}
                onChange={(e) => setParams({ start: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="filter-end" className="text-xs font-normal text-muted-foreground">
                End
              </Label>
              <Input
                id="filter-end"
                type="date"
                defaultValue={searchParams.get("end") ?? ""}
                onChange={(e) => setParams({ end: e.target.value })}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Shows only trailers available for the whole range.
          </p>
        </fieldset>
      )}

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">
          {mode === "rental" ? "Daily rate" : "Price"}
        </legend>
        <div className="grid grid-cols-2 gap-2">
          <div className="grid gap-1.5">
            <Label htmlFor="filter-min-price" className="text-xs font-normal text-muted-foreground">
              Min
            </Label>
            <Input
              id="filter-min-price"
              type="number"
              min={0}
              placeholder="0"
              defaultValue={searchParams.get("min_price") ?? ""}
              onBlur={(e) => setParams({ min_price: e.target.value })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="filter-max-price" className="text-xs font-normal text-muted-foreground">
              Max
            </Label>
            <Input
              id="filter-max-price"
              type="number"
              min={0}
              placeholder="Any"
              defaultValue={searchParams.get("max_price") ?? ""}
              onBlur={(e) => setParams({ max_price: e.target.value })}
            />
          </div>
        </div>
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor="filter-length">Minimum length (ft)</Label>
        <Select
          value={searchParams.get("min_length") ?? ANY}
          onValueChange={(value) => setParams({ min_length: value })}
        >
          <SelectTrigger id="filter-length" className="w-full">
            <SelectValue placeholder="Any size" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any size</SelectItem>
            <SelectItem value="12">12 ft or longer</SelectItem>
            <SelectItem value="16">16 ft or longer</SelectItem>
            <SelectItem value="20">20 ft or longer</SelectItem>
            <SelectItem value="24">24 ft or longer</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="filter-featured">Show</Label>
        <Select
          value={searchParams.get("featured") ?? ANY}
          onValueChange={(value) => setParams({ featured: value })}
        >
          <SelectTrigger id="filter-featured" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>All trailers</SelectItem>
            <SelectItem value="true">Featured only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={() => router.push(pathname)}
        >
          <X className="mr-1 size-4" aria-hidden />
          Clear all filters
        </Button>
      )}
    </div>
  )
}

export function TrailerSort() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  return (
    <Select
      value={searchParams.get("sort") ?? "featured"}
      onValueChange={(value) => {
        const params = new URLSearchParams(searchParams.toString())
        if (value === "featured") params.delete("sort")
        else params.set("sort", value)
        params.delete("page")
        router.push(`${pathname}?${params.toString()}`)
      }}
    >
      <SelectTrigger className="w-[190px]" aria-label="Sort trailers">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="featured">Featured first</SelectItem>
        <SelectItem value="price_asc">Price: low to high</SelectItem>
        <SelectItem value="price_desc">Price: high to low</SelectItem>
        <SelectItem value="size_asc">Size: small to large</SelectItem>
        <SelectItem value="size_desc">Size: large to small</SelectItem>
        <SelectItem value="name">Name A–Z</SelectItem>
      </SelectContent>
    </Select>
  )
}
