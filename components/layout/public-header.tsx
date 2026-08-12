"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Phone, Truck } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { MobileNavigation } from "@/components/layout/mobile-navigation"
import {
  PUBLIC_NAV,
  isNavItemActive,
} from "@/components/layout/public-nav-items"

export function PublicHeader({
  companyName,
  companyPhone,
}: {
  companyName: string
  companyPhone: string
}) {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      {/* Utility strip: phone is the highest-intent action for this business. */}
      <div className="hidden border-b bg-stone-950 text-stone-300 lg:block">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 text-xs sm:px-6 lg:px-8">
          <p>Commercial food trailer rentals, sales and custom manufacturing</p>
          {companyPhone && (
            <a
              href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
              className="flex items-center gap-1.5 font-medium hover:text-white"
            >
              <Phone className="size-3.5" aria-hidden />
              {companyPhone}
            </a>
          )}
        </div>
      </div>

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight"
        >
          {/* Logo placeholder — swap for the company mark when available. */}
          <span
            className="flex size-9 items-center justify-center rounded-md bg-orange-600 text-white"
            aria-hidden
          >
            <Truck className="size-5" />
          </span>
          <span className="max-w-[12rem] truncate sm:max-w-none">
            {companyName}
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {PUBLIC_NAV.map((item) => {
            const active = isNavItemActive(item, pathname)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                  active && "text-foreground"
                )}
              >
                {item.name}
              </Link>
            )
          })}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Button variant="outline" asChild>
            <Link href="/rentals">Browse Trailers</Link>
          </Button>
          <Button asChild>
            <Link href="/quote">Get a Quote</Link>
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {companyPhone && (
            <Button variant="outline" size="icon" asChild>
              <a
                href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
                aria-label={`Call ${companyPhone}`}
              >
                <Phone className="size-4" aria-hidden />
              </a>
            </Button>
          )}
          <MobileNavigation
            companyName={companyName}
            companyPhone={companyPhone}
          />
        </div>
      </div>
    </header>
  )
}
