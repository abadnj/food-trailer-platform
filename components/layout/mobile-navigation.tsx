"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Menu, Phone } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  PUBLIC_NAV,
  isNavItemActive,
} from "@/components/layout/public-nav-items"

export function MobileNavigation({
  companyName,
  companyPhone,
}: {
  companyName: string
  companyPhone: string
}) {
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild className="lg:hidden">
        <Button variant="outline" size="icon" aria-label="Open main menu">
          <Menu className="size-5" aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-80 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{companyName}</SheetTitle>
        </SheetHeader>
        <nav aria-label="Main" className="grid gap-1 px-4 pb-8">
          {PUBLIC_NAV.map((item) => {
            const active = isNavItemActive(item, pathname)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-2.5 text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                  active && "bg-muted text-foreground"
                )}
              >
                {item.name}
              </Link>
            )
          })}

          <Button asChild size="lg" className="mt-4">
            <Link href="/quote" onClick={() => setOpen(false)}>
              Get a Quote
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="mt-2">
            <Link href="/rentals" onClick={() => setOpen(false)}>
              Browse Trailers
            </Link>
          </Button>

          {companyPhone && (
            <a
              href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
              className="mt-4 flex items-center justify-center gap-2 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <Phone className="size-4" aria-hidden />
              {companyPhone}
            </a>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  )
}
