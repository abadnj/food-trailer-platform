"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BadgeDollarSign,
  Boxes,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileSignature,
  FileText,
  Gauge,
  KeyRound,
  LayoutDashboard,
  MessagesSquare,
  Plug,
  Receipt,
  Repeat,
  ScrollText,
  Settings,
  ShieldCheck,
  Truck,
  UserRound,
  Users,
  Wand2,
  Wrench,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

export interface NavItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  /** Permission required to see this item; undefined means always visible. */
  permission?: string
  /** Reserved for a later phase — rendered inert, never linked. */
  comingSoon?: boolean
}

/**
 * Admin navigation.
 *
 * The "Coming later" groups reserve the information architecture for Phase 2+
 * modules so the sidebar's shape is settled now. Those entries are inert by
 * design: no href, no route, clearly labelled — the alternative is stub pages
 * that look real and mislead operators.
 */
export const ADMIN_NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [{ name: "Dashboard", href: "/admin", icon: LayoutDashboard }],
  },
  {
    section: "Sales",
    items: [
      { name: "Customers", href: "/admin/customers", icon: Users, permission: "customers.view" },
      { name: "Leads", href: "/admin/leads", icon: UserRound, permission: "leads.view" },
      { name: "Quotes", href: "/admin/quotes", icon: FileText, permission: "quotes.view" },
    ],
  },
  {
    section: "Rental engine",
    items: [
      { name: "Calendar", href: "/admin/calendar", icon: CalendarRange, permission: "calendar.view" },
      { name: "Reservations", href: "/admin/reservations", icon: ClipboardList, permission: "reservations.view" },
      { name: "Rentals", href: "/admin/rentals", icon: KeyRound, permission: "rentals.view" },
      { name: "Documents", href: "/admin/documents", icon: FileText, permission: "documents.view" },
    ],
  },
  {
    section: "Operations",
    items: [
      { name: "Trailers", href: "/admin/trailers", icon: Truck, permission: "trailers.view" },
      { name: "Pricing", href: "/admin/pricing", icon: BadgeDollarSign, permission: "pricing.view" },
    ],
  },
  {
    section: "System",
    items: [
      { name: "Settings", href: "/admin/settings", icon: Settings, permission: "settings.view" },
      { name: "Audit Log", href: "/admin/audit-log", icon: ScrollText, permission: "settings.view" },
    ],
  },
  {
    section: "Rental engine · coming later",
    items: [
      { name: "Recurring Rentals", href: "#", icon: Repeat, comingSoon: true },
      { name: "Deliveries", href: "#", icon: Truck, comingSoon: true },
    ],
  },
  {
    section: "Fleet care · coming later",
    items: [
      { name: "Maintenance", href: "#", icon: Wrench, comingSoon: true },
      { name: "Inspections", href: "#", icon: ClipboardCheck, comingSoon: true },
      { name: "Inventory", href: "#", icon: Boxes, comingSoon: true },
    ],
  },
  {
    section: "Money & paperwork · coming later",
    items: [
      { name: "Contracts", href: "#", icon: FileSignature, comingSoon: true },
      { name: "Invoices", href: "#", icon: Receipt, comingSoon: true },
      { name: "Payments", href: "#", icon: CreditCard, comingSoon: true },
      { name: "Reports", href: "#", icon: Gauge, comingSoon: true },
    ],
  },
  {
    section: "Platform · coming later",
    items: [
      { name: "Communications", href: "#", icon: MessagesSquare, comingSoon: true },
      { name: "Automations", href: "#", icon: Wand2, comingSoon: true },
      { name: "Integrations", href: "#", icon: Plug, comingSoon: true },
      { name: "Users", href: "#", icon: Users, comingSoon: true },
      { name: "Roles", href: "#", icon: ShieldCheck, comingSoon: true },
    ],
  },
]

export function AdminNav({
  permissions,
  onNavigate,
}: {
  permissions: string[]
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const permissionSet = new Set(permissions)

  return (
    <nav className="grid gap-6 px-3 py-4" aria-label="Admin">
      {ADMIN_NAV.map((group) => {
        const visible = group.items.filter(
          (item) => !item.permission || permissionSet.has(item.permission)
        )
        if (visible.length === 0) return null

        const reserved = group.section.includes("coming later")

        return (
          <div key={group.section}>
            <p
              className={cn(
                "px-3 pb-2 text-xs font-semibold uppercase tracking-wider",
                reserved ? "text-stone-600" : "text-muted-foreground"
              )}
            >
              {group.section}
            </p>
            <ul className="grid gap-0.5">
              {visible.map((item) => {
                if (item.comingSoon) {
                  return (
                    <li key={item.name}>
                      <span
                        className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-stone-500"
                        aria-disabled="true"
                        title="Planned for a later phase — not available yet"
                      >
                        <item.icon className="size-4 shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </span>
                    </li>
                  )
                }

                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href)

                return (
                  <li key={item.name}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-stone-800 text-stone-50"
                          : "text-stone-300 hover:bg-stone-800/60 hover:text-stone-50"
                      )}
                    >
                      <item.icon className="size-4 shrink-0" />
                      {item.name}
                    </Link>
                  </li>
                )
              })}
            </ul>
            {reserved && (
              <p className="px-3 pt-2 text-xs text-stone-600">
                <Badge
                  variant="outline"
                  className="border-stone-700 font-normal text-stone-500"
                >
                  Phase 2+
                </Badge>
              </p>
            )}
          </div>
        )
      })}
    </nav>
  )
}
