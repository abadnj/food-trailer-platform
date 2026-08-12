/**
 * Single source of truth for public navigation, shared by the desktop header
 * and the mobile drawer so the two can never drift apart.
 */
export interface PublicNavItem {
  name: string
  href: string
  /** Additional paths that should also mark this item active. */
  matches?: string[]
}

export const PUBLIC_NAV: PublicNavItem[] = [
  { name: "Rent Trailers", href: "/rentals" },
  { name: "Trailers for Sale", href: "/sales" },
  { name: "Custom Builds", href: "/custom-builds" },
  {
    name: "How It Works",
    href: "/rental-requirements",
    matches: ["/insurance-requirements", "/delivery-areas", "/faq"],
  },
  { name: "About", href: "/about" },
  { name: "Contact", href: "/contact" },
]

export function isNavItemActive(item: PublicNavItem, pathname: string): boolean {
  if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return true
  return (item.matches ?? []).some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  )
}
