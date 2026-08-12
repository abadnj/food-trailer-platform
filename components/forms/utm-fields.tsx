"use client"

import * as React from "react"
import { usePathname, useSearchParams } from "next/navigation"

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const

const FIELD_KEYS = [...UTM_KEYS, "landing_page"] as const

const STORAGE_KEY = "marketing_attribution"

/**
 * Hidden inputs that carry marketing attribution into form submissions.
 * UTM parameters seen on any page are kept in sessionStorage so they survive
 * navigation to the form page.
 *
 * The effect writes straight to the input elements rather than through state:
 * sessionStorage and the DOM are both external systems, and syncing them is
 * exactly what an effect is for — no re-render needed.
 */
export function UtmFields() {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const containerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    let stored: Record<string, string> = {}
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "{}")
    } catch {
      stored = {}
    }

    for (const key of UTM_KEYS) {
      const value = searchParams.get(key)
      if (value) stored[key] = value
    }
    if (!stored.landing_page) {
      stored.landing_page = pathname
    }

    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    } catch {
      // Storage unavailable (private mode) — attribution is best-effort.
    }

    for (const key of FIELD_KEYS) {
      const input = containerRef.current?.querySelector<HTMLInputElement>(
        `input[name="${key}"]`
      )
      if (input) input.value = stored[key] ?? ""
    }
  }, [searchParams, pathname])

  return (
    <div ref={containerRef}>
      {FIELD_KEYS.map((key) => (
        <input key={key} type="hidden" name={key} defaultValue="" />
      ))}
      {/* Honeypot field — hidden from real users, bots fill it in. */}
      <div className="absolute -left-[9999px] size-px overflow-hidden" aria-hidden>
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
    </div>
  )
}
