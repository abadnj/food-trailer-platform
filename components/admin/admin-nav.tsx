"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BadgeDollarSign,
  CalendarRange,
  ClipboardList,
  CreditCard,
  FileText,
  Gauge,
  LayoutDashboard,
  Plug,
  Receipt,
  Settings,
  Truck,
  UserRound,
  Users,
  Wrench,
} from "lucide-react"

import { cn } from "@/lib/utils"

export interface NavItem {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  permission?: string
  comingSoon?: boolean
}

export const ADMIN_NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
    ],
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
    section: "Operations",
    items: [
      { name: "Trailers", href: "/admin/trailers", icon: Truck, permission: "trailers.view" },
      { name: "Pricing", href: "/admin/pricing", icon: BadgeDollarSign, permission: "pricing.view" },
    ],
  },
  {
    section: "Coming soon",
    items: [
      { name: "Bookings", href: "#", icon: ClipboardList, comingSoon: true },
      { name: "Calendar", href: "#", icon: CalendarRange, comingSoon: true },
      { name: "Maintenance", href: "#", icon: Wrench, comingSoon: true },
      { name: "Invoices", href: "#", icon: Receipt, comingSoon: true },
      { name: "Payments", href: "#", icon: CreditCard, comingSoon: true },
      { name: "Reports", href: "#", icon: Gauge, comingSoon: true },
      { name: "Integrations", href: "#", icon: Plug, comingSoon: true },
    ],
  },
  {
    section: "System",
    items: [
      { name: "Settings", href: "/admin/settings", icon: Settings, permission: "settings.view" },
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

        return (
          <div key={group.section}>
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {group.section}
            </p>
            <ul className="grid gap-0.5">
              {visible.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href)

                if (item.comingSoon) {
                  return (
                    <li key={item.name}>
                      <span
                        className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/50"
                        title="Available in a future phase"
                      >
                        <item.icon className="size-4" />
                        {item.name}
                      </span>
                    </li>
                  )
                }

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
                      <item.icon className="size-4" />
                      {item.name}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}
