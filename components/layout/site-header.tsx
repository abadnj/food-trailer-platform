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

const navigation = [
  { name: "Rentals", href: "/rentals" },
  { name: "Trailers for Sale", href: "/sales" },
  { name: "Custom Builds", href: "/custom-builds" },
  { name: "About", href: "/about" },
  { name: "FAQ", href: "/faq" },
  { name: "Contact", href: "/contact" },
]

export function SiteHeader({
  companyName,
  companyPhone,
}: {
  companyName: string
  companyPhone: string
}) {
  const pathname = usePathname()
  const [open, setOpen] = React.useState(false)

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="text-lg font-bold tracking-tight">
          {companyName}
        </Link>

        <nav className="hidden items-center gap-6 lg:flex">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                pathname.startsWith(item.href) && "text-foreground"
              )}
            >
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {companyPhone && (
            <a
              href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
              className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <Phone className="size-4" aria-hidden />
              {companyPhone}
            </a>
          )}
          <Button asChild>
            <Link href="/quote">Get a Quote</Link>
          </Button>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="lg:hidden">
            <Button variant="outline" size="icon" aria-label="Open menu">
              <Menu className="size-5" aria-hidden />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72">
            <SheetHeader>
              <SheetTitle>{companyName}</SheetTitle>
            </SheetHeader>
            <nav className="grid gap-1 px-4">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "rounded-md px-3 py-2 text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                    pathname.startsWith(item.href) && "bg-muted text-foreground"
                  )}
                >
                  {item.name}
                </Link>
              ))}
              <Button asChild className="mt-4">
                <Link href="/quote" onClick={() => setOpen(false)}>
                  Get a Quote
                </Link>
              </Button>
              {companyPhone && (
                <a
                  href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
                  className="mt-2 flex items-center justify-center gap-2 py-2 text-sm font-medium text-muted-foreground"
                >
                  <Phone className="size-4" aria-hidden />
                  {companyPhone}
                </a>
              )}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
