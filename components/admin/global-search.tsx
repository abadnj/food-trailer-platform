"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"

import {
  globalAdminSearch,
  type SearchGroup,
} from "@/app/admin/search-actions"

/**
 * Jump-to search across customers, leads, quotes and trailers.
 *
 * Queries run on the server under the caller's session, capped per entity, so
 * nothing pulls a full table into the browser. Results are keyboard navigable
 * because this is a power-user tool.
 */
export function GlobalSearch() {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [term, setTerm] = React.useState("")
  const [groups, setGroups] = React.useState<SearchGroup[]>([])
  const [pending, setPending] = React.useState(false)
  const [activeIndex, setActiveIndex] = React.useState(0)

  const flatHits = React.useMemo(
    () => groups.flatMap((group) => group.hits),
    [groups]
  )

  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  // Incremented per request so a slow earlier response can't overwrite a newer one.
  const requestRef = React.useRef(0)

  /**
   * Debounced search, driven by the input event rather than an effect: the
   * fetch is a response to the user typing, not a synchronisation of state.
   */
  function onTermChange(next: string) {
    setTerm(next)

    if (debounceRef.current) clearTimeout(debounceRef.current)

    const query = next.trim()
    if (query.length < 2) {
      requestRef.current += 1
      setGroups([])
      setPending(false)
      return
    }

    setPending(true)
    const requestId = ++requestRef.current

    debounceRef.current = setTimeout(async () => {
      try {
        const results = await globalAdminSearch(query)
        if (requestRef.current !== requestId) return
        setGroups(results)
        setActiveIndex(0)
      } catch {
        if (requestRef.current === requestId) setGroups([])
      } finally {
        if (requestRef.current === requestId) setPending(false)
      }
    }, 250)
  }

  React.useEffect(
    () => () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    },
    []
  )

  // Cmd/Ctrl+K opens the dialog, matching the convention operators expect.
  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  function go(href: string) {
    setOpen(false)
    setTerm("")
    setGroups([])
    router.push(href)
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (flatHits.length === 0) return

    if (event.key === "ArrowDown") {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % flatHits.length)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setActiveIndex((index) => (index - 1 + flatHits.length) % flatHits.length)
    } else if (event.key === "Enter") {
      event.preventDefault()
      const hit = flatHits[activeIndex]
      if (hit) go(hit.href)
    }
  }

  let runningIndex = -1

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-start gap-2 text-muted-foreground sm:w-64"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="truncate">Search…</span>
          <kbd className="ml-auto hidden rounded border bg-muted px-1.5 py-0.5 text-xs font-medium sm:inline">
            ⌘K
          </kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="top-24 max-h-[70vh] translate-y-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-4">
          <DialogTitle className="sr-only">Search admin records</DialogTitle>
          <DialogDescription className="sr-only">
            Search customers, leads, quotes and trailers.
          </DialogDescription>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            {/* Focusing on open is expected for a command palette. */}
            <Input
              autoFocus
              value={term}
              onChange={(event) => onTermChange(event.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="Customer, company, email, phone, quote number, unit number or VIN"
              aria-label="Search admin records"
              className="pl-9"
            />
            {pending && (
              <Loader2
                className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
                aria-hidden
              />
            )}
          </div>
        </DialogHeader>

        <div className="max-h-[50vh] overflow-y-auto p-2" aria-live="polite">
          {term.trim().length < 2 ? (
            <p className="p-4 text-sm text-muted-foreground">
              Type at least two characters to search.
            </p>
          ) : groups.length === 0 && !pending ? (
            <p className="p-4 text-sm text-muted-foreground">
              No matches for &ldquo;{term.trim()}&rdquo;.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.entity} className="mb-2">
                <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.entity}
                </p>
                <ul>
                  {group.hits.map((hit) => {
                    runningIndex += 1
                    const isActive = runningIndex === activeIndex
                    return (
                      <li key={hit.id}>
                        <button
                          type="button"
                          onClick={() => go(hit.href)}
                          aria-current={isActive ? "true" : undefined}
                          className={`flex w-full flex-col items-start gap-0.5 rounded-md px-3 py-2 text-left transition-colors ${
                            isActive ? "bg-muted" : "hover:bg-muted/60"
                          }`}
                        >
                          <span className="truncate text-sm font-medium">
                            {hit.title}
                          </span>
                          <span className="truncate text-xs text-muted-foreground">
                            {hit.subtitle}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {group.truncated && (
                  <p className="px-3 py-1 text-xs text-muted-foreground">
                    More matches exist — narrow your search or use the{" "}
                    {group.entity.toLowerCase()} list filters.
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
