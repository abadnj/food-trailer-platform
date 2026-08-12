"use client"

import * as React from "react"
import Link from "next/link"
import { LogOut, Menu, PanelsTopLeft } from "lucide-react"

import { logout } from "@/lib/auth/actions"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { AdminNav } from "@/components/admin/admin-nav"
import { GlobalSearch } from "@/components/admin/global-search"

export function AdminShell({
  permissions,
  userName,
  userEmail,
  children,
}: {
  permissions: string[]
  userName: string
  userEmail: string
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const initials =
    userName
      .split(" ")
      .map((part) => part.charAt(0))
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"

  return (
    <div className="flex min-h-svh bg-muted/30">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-stone-950 text-stone-50 lg:flex">
        <div className="flex h-16 items-center gap-2 border-b border-stone-800 px-5">
          <PanelsTopLeft className="size-5 text-orange-500" aria-hidden />
          <Link href="/admin" className="font-semibold tracking-tight">
            Operations
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto">
          <AdminNav permissions={permissions} />
        </div>
        <div className="border-t border-stone-800 p-3">
          <Link
            href="/"
            className="block rounded-md px-3 py-2 text-sm text-stone-400 hover:bg-stone-800/60 hover:text-stone-50"
          >
            View public site
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b bg-background px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild className="lg:hidden">
                <Button variant="outline" size="icon" aria-label="Open navigation">
                  <Menu className="size-5" aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-72 overflow-y-auto bg-stone-950 p-0 text-stone-50"
              >
                <SheetHeader className="border-b border-stone-800">
                  <SheetTitle className="text-stone-50">Operations</SheetTitle>
                </SheetHeader>
                <AdminNav
                  permissions={permissions}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>
            <span className="font-semibold lg:hidden">Operations</span>
          </div>

          <div className="mx-auto hidden sm:block">
            <GlobalSearch />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-stone-900 text-xs font-semibold text-stone-50">
                  {initials}
                </span>
                <span className="hidden text-sm sm:inline">{userName}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <p className="text-sm font-medium">{userName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {userEmail}
                </p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/">View public site</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/portal">Customer portal</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <form action={logout} className="w-full">
                  <button type="submit" className="flex w-full items-center gap-2">
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </button>
                </form>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
