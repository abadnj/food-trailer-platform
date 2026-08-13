"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CalendarCheck,
  FileText,
  Home,
  MapPin,
  Truck,
  User,
} from "lucide-react"

import { cn } from "@/lib/utils"

const LINKS = [
  { href: "/portal", label: "Dashboard", icon: Home },
  { href: "/portal/reservations", label: "Reservations", icon: CalendarCheck },
  { href: "/portal/rentals", label: "Rentals", icon: Truck },
  { href: "/portal/documents", label: "Documents", icon: FileText },
  { href: "/portal/profile", label: "Profile", icon: User },
  { href: "/portal/addresses", label: "Addresses", icon: MapPin },
] as const

/**
 * Customer portal navigation.
 *
 * Horizontally scrollable on small screens rather than collapsed behind a menu:
 * there are only six destinations, and a phone user should be able to see them
 * all without an extra tap.
 */
export function PortalNav() {
  const pathname = usePathname()

  return (
    <nav aria-label="Account sections" className="border-b bg-background">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <ul className="-mb-px flex gap-1 overflow-x-auto">
          {LINKS.map((link) => {
            const active =
              link.href === "/portal"
                ? pathname === "/portal"
                : pathname.startsWith(link.href)
            const Icon = link.icon

            return (
              <li key={link.href} className="shrink-0">
                <Link
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                    active
                      ? "border-foreground text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {link.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}
