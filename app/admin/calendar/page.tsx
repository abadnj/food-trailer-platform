import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import {
  dayGrid,
  loadCalendarEvents,
  monthGrid,
  weekGrid,
  type CalendarEvent,
  type CalendarEventKind,
} from "@/lib/db/calendar"
import { firstParam } from "@/lib/db/pagination"
import { Button } from "@/components/ui/button"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { FilterSelect } from "@/components/admin/filter-select"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = { title: "Calendar" }

type SearchParams = Record<string, string | string[] | undefined>

const VIEWS = ["month", "week", "day"] as const
type View = (typeof VIEWS)[number]

export default async function AdminCalendarPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  await requirePermission("calendar.view")
  const params = await searchParams
  const supabase = await createClient()

  const view = (VIEWS.find((v) => v === firstParam(params.view)) ??
    "month") as View
  const anchorParam = firstParam(params.date)
  // Anchor comes from the URL so paging is shareable and bookmarkable, and the
  // server never depends on the browser's clock for what to render.
  const anchor = anchorParam && /^\d{4}-\d{2}-\d{2}$/.test(anchorParam)
    ? new Date(`${anchorParam}T00:00:00.000Z`)
    : new Date()

  const locationId = firstParam(params.location)
  const trailerId = firstParam(params.trailer)
  const kindParam = firstParam(params.kind)
  const kinds: CalendarEventKind[] | undefined =
    kindParam === "reservation" || kindParam === "rental" || kindParam === "block"
      ? [kindParam]
      : undefined

  const grid =
    view === "month"
      ? monthGrid(anchor.getUTCFullYear(), anchor.getUTCMonth())
      : view === "week"
        ? weekGrid(anchor)
        : dayGrid(anchor)

  const [{ data: locations }, { data: trailers }, events] = await Promise.all([
    supabase.from("locations").select("id, name").eq("is_active", true).order("name"),
    supabase
      .from("trailers")
      .select("id, name")
      .is("deleted_at", null)
      .order("name"),
    loadCalendarEvents(
      { from: grid.from, to: grid.to },
      { locationId, trailerId, kinds }
    ),
  ])

  const { previous, next, label } = navigation(view, anchor)

  const query = (overrides: Record<string, string | undefined>) => {
    const search = new URLSearchParams()
    const base: Record<string, string | undefined> = {
      view,
      date: anchorParam ?? undefined,
      location: locationId,
      trailer: trailerId,
      kind: kindParam,
      ...overrides,
    }
    for (const [key, value] of Object.entries(base)) {
      if (value) search.set(key, value)
    }
    const qs = search.toString()
    return qs ? `/admin/calendar?${qs}` : "/admin/calendar"
  }

  return (
    <>
      <AdminPageHeader
        title="Calendar"
        description="Holds, confirmed reservations, rentals and operational blocks across the fleet."
      />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border">
            {VIEWS.map((option) => (
              <Link
                key={option}
                href={query({ view: option })}
                className={
                  option === view
                    ? "bg-foreground px-3 py-1.5 text-sm font-medium capitalize text-background first:rounded-l-md last:rounded-r-md"
                    : "px-3 py-1.5 text-sm capitalize text-muted-foreground hover:text-foreground"
                }
                aria-current={option === view ? "page" : undefined}
              >
                {option}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" asChild>
              <Link href={query({ date: previous })} aria-label="Previous period">
                <ChevronLeft className="size-4" aria-hidden />
              </Link>
            </Button>
            <Button variant="outline" size="icon" asChild>
              <Link href={query({ date: next })} aria-label="Next period">
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href={query({ date: undefined })}>Today</Link>
            </Button>
          </div>

          <p className="text-sm font-semibold">{label}</p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <FilterSelect
            paramName="kind"
            label="Type"
            allLabel="All types"
            options={[
              { value: "reservation", label: "Reservations" },
              { value: "rental", label: "Rentals" },
              { value: "block", label: "Operational blocks" },
            ]}
          />
          <FilterSelect
            paramName="trailer"
            label="Trailer"
            allLabel="All trailers"
            options={(trailers ?? []).map((t) => ({ value: t.id, label: t.name }))}
          />
          <FilterSelect
            paramName="location"
            label="Location"
            allLabel="All locations"
            options={(locations ?? []).map((l) => ({ value: l.id, label: l.name }))}
          />
        </div>
      </div>

      {events.length === 0 && (
        <EmptyState
          title="Nothing scheduled in this period."
          description="Try a different month, or clear the filters."
          className="mb-4"
        />
      )}

      {view === "month" ? (
        <MonthView days={grid.days} events={events} anchor={anchor} />
      ) : (
        <ListView days={grid.days} events={events} />
      )}

      <p className="mt-4 text-xs text-muted-foreground">
        Only the visible period is loaded, so the calendar stays fast as history
        grows.
      </p>
    </>
  )
}

function eventsForDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const dayStart = day.toISOString()
  const next = new Date(day)
  next.setUTCDate(next.getUTCDate() + 1)
  const dayEnd = next.toISOString()
  // Same overlap rule as the query, so a multi-day booking appears on each of
  // its days rather than only the first.
  return events.filter((event) => event.start < dayEnd && event.end > dayStart)
}

const TONE: Record<CalendarEventKind, string> = {
  reservation: "border-amber-500/40 bg-amber-500/10 text-amber-900",
  rental: "border-emerald-600/40 bg-emerald-600/10 text-emerald-900",
  block: "border-slate-400/40 bg-slate-400/10 text-slate-700",
}

function MonthView({
  days,
  events,
  anchor,
}: {
  days: Date[]
  events: CalendarEvent[]
  anchor: Date
}) {
  const currentMonth = anchor.getUTCMonth()

  return (
    // Scrolls inside its own container on narrow screens rather than making the
    // whole page scroll sideways.
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-7 border-b text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
            <div key={label} className="px-2 py-2">
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayEvents = eventsForDay(events, day)
            const outside = day.getUTCMonth() !== currentMonth
            return (
              <div
                key={day.toISOString()}
                className={
                  outside
                    ? "min-h-[110px] border-b border-r bg-muted/30 p-1.5"
                    : "min-h-[110px] border-b border-r p-1.5"
                }
              >
                <p
                  className={
                    outside
                      ? "mb-1 text-xs text-muted-foreground"
                      : "mb-1 text-xs font-medium"
                  }
                >
                  {day.getUTCDate()}
                </p>
                <ul className="space-y-1">
                  {dayEvents.slice(0, 3).map((event) => (
                    <li key={`${event.kind}-${event.id}`}>
                      <Link
                        href={event.href}
                        className={`block truncate rounded border px-1.5 py-0.5 text-[11px] leading-tight ${TONE[event.kind]}`}
                        title={`${event.trailerName} · ${event.title} · ${event.detail}`}
                      >
                        {event.trailerName}: {event.title}
                      </Link>
                    </li>
                  ))}
                  {dayEvents.length > 3 && (
                    <li className="px-1.5 text-[11px] text-muted-foreground">
                      +{dayEvents.length - 3} more
                    </li>
                  )}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function ListView({
  days,
  events,
}: {
  days: Date[]
  events: CalendarEvent[]
}) {
  return (
    <div className="space-y-4">
      {days.map((day) => {
        const dayEvents = eventsForDay(events, day)
        return (
          <section key={day.toISOString()} className="rounded-lg border bg-background">
            <h2 className="border-b px-4 py-2 text-sm font-semibold">
              {day.toLocaleDateString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
                timeZone: "UTC",
              })}
            </h2>
            {dayEvents.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted-foreground">
                Nothing scheduled.
              </p>
            ) : (
              <ul className="divide-y">
                {dayEvents.map((event) => (
                  <li key={`${event.kind}-${event.id}`} className="px-4 py-2.5">
                    <Link
                      href={event.href}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm hover:underline"
                    >
                      <span className="font-medium">
                        {event.trailerName}: {event.title}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-xs capitalize ${TONE[event.kind]}`}
                      >
                        {event.kind} · {event.status.replace(/_/g, " ")}
                      </span>
                    </Link>
                    {event.detail && (
                      <p className="text-xs text-muted-foreground">
                        {event.detail}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}

function navigation(view: View, anchor: Date) {
  const shift = (days: number) => {
    const next = new Date(anchor)
    next.setUTCDate(next.getUTCDate() + days)
    return next.toISOString().slice(0, 10)
  }

  if (view === "month") {
    const prev = new Date(
      Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() - 1, 1)
    )
    const next = new Date(
      Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 1)
    )
    return {
      previous: prev.toISOString().slice(0, 10),
      next: next.toISOString().slice(0, 10),
      label: anchor.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    }
  }

  if (view === "week") {
    return {
      previous: shift(-7),
      next: shift(7),
      label: `Week of ${anchor.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })}`,
    }
  }

  return {
    previous: shift(-1),
    next: shift(1),
    label: anchor.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }),
  }
}
