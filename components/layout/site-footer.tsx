import Link from "next/link"

const footerLinks = {
  Services: [
    { name: "Trailer Rentals", href: "/rentals" },
    { name: "Trailers for Sale", href: "/sales" },
    { name: "Custom Manufacturing", href: "/custom-builds" },
    { name: "Request a Quote", href: "/quote" },
  ],
  Resources: [
    { name: "Rental Requirements", href: "/rental-requirements" },
    { name: "Insurance Requirements", href: "/insurance-requirements" },
    { name: "Delivery Areas", href: "/delivery-areas" },
    { name: "FAQ", href: "/faq" },
  ],
  Company: [
    { name: "About Us", href: "/about" },
    { name: "Contact", href: "/contact" },
    { name: "Privacy Policy", href: "/privacy" },
    { name: "Terms of Service", href: "/terms" },
  ],
}

export function SiteFooter({
  companyName,
  companyPhone,
  companyEmail,
}: {
  companyName: string
  companyPhone: string
  companyEmail: string
}) {
  return (
    <footer className="border-t bg-muted/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-lg font-bold tracking-tight">{companyName}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Rent. Buy. Build. Food trailers done right.
            </p>
            <div className="mt-4 space-y-1 text-sm text-muted-foreground">
              {companyPhone && (
                <p>
                  <a
                    href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
                    className="hover:text-foreground"
                  >
                    {companyPhone}
                  </a>
                </p>
              )}
              {companyEmail && (
                <p>
                  <a href={`mailto:${companyEmail}`} className="hover:text-foreground">
                    {companyEmail}
                  </a>
                </p>
              )}
            </div>
          </div>
          {Object.entries(footerLinks).map(([heading, links]) => (
            <nav key={heading} aria-label={heading}>
              <p className="text-sm font-semibold">{heading}</p>
              <ul className="mt-3 space-y-2">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-10 border-t pt-6 text-xs text-muted-foreground">
          © {new Date().getFullYear()} {companyName}. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
