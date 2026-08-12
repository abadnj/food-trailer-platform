import Link from "next/link"
import { Mail, MapPin, Phone, Truck } from "lucide-react"

const footerColumns: { heading: string; links: { name: string; href: string }[] }[] = [
  {
    heading: "Rentals",
    links: [
      { name: "Browse Rental Trailers", href: "/rentals" },
      { name: "How Rentals Work", href: "/rental-requirements" },
      { name: "Delivery Areas", href: "/delivery-areas" },
      { name: "Request a Quote", href: "/quote" },
    ],
  },
  {
    heading: "Sales",
    links: [
      { name: "Trailers for Sale", href: "/sales" },
      { name: "Request Purchase Quote", href: "/quote?type=sale" },
    ],
  },
  {
    heading: "Custom Builds",
    links: [
      { name: "Custom Manufacturing", href: "/custom-builds" },
      { name: "Start a Build", href: "/quote?type=custom_build" },
    ],
  },
  {
    heading: "Company",
    links: [
      { name: "About Us", href: "/about" },
      { name: "Contact", href: "/contact" },
    ],
  },
  {
    heading: "Support",
    links: [
      { name: "FAQ", href: "/faq" },
      { name: "Rental Requirements", href: "/rental-requirements" },
      { name: "Insurance Requirements", href: "/insurance-requirements" },
    ],
  },
]

export function PublicFooter({
  companyName,
  companyPhone,
  companyEmail,
  serviceArea,
  location,
}: {
  companyName: string
  companyPhone: string
  companyEmail: string
  serviceArea?: string
  location?: {
    city: string | null
    state: string | null
  } | null
}) {
  const base = [location?.city, location?.state].filter(Boolean).join(", ")

  return (
    <footer className="border-t bg-stone-950 text-stone-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
          <div>
            <p className="flex items-center gap-2 text-base font-bold tracking-tight text-white">
              <span
                className="flex size-8 items-center justify-center rounded-md bg-orange-600 text-white"
                aria-hidden
              >
                <Truck className="size-4" />
              </span>
              {companyName}
            </p>
            <p className="mt-3 text-sm text-stone-400">
              Rent. Buy. Build. Commercial food trailers, maintained and
              manufactured by people who run them.
            </p>

            <address className="mt-5 space-y-2 text-sm not-italic">
              {companyPhone && (
                <p className="flex items-center gap-2">
                  <Phone className="size-4 shrink-0 text-orange-500" aria-hidden />
                  <a
                    href={`tel:${companyPhone.replace(/[^0-9+]/g, "")}`}
                    className="hover:text-white"
                  >
                    {companyPhone}
                  </a>
                </p>
              )}
              {companyEmail && (
                <p className="flex items-center gap-2">
                  <Mail className="size-4 shrink-0 text-orange-500" aria-hidden />
                  <a href={`mailto:${companyEmail}`} className="hover:text-white">
                    {companyEmail}
                  </a>
                </p>
              )}
              {base && (
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 shrink-0 text-orange-500" aria-hidden />
                  {base}
                </p>
              )}
            </address>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Service area
              </p>
              <p className="mt-1 text-sm text-stone-400">
                {serviceArea ??
                  `Serving ${base || "the surrounding region"} and the wider region. See delivery areas for current zones.`}
              </p>
              <Link
                href="/delivery-areas"
                className="mt-1 inline-block text-sm font-medium text-orange-400 hover:text-orange-300"
              >
                View delivery areas
              </Link>
            </div>
          </div>

          {footerColumns.map((column) => (
            <nav key={column.heading} aria-label={column.heading}>
              <p className="text-sm font-semibold text-white">{column.heading}</p>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={`${column.heading}-${link.href}-${link.name}`}>
                    <Link
                      href={link.href}
                      className="text-sm text-stone-400 hover:text-white"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-stone-800 pt-6">
          <p className="text-xs text-stone-500">
            © {new Date().getFullYear()} {companyName}. All rights reserved.
          </p>
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/privacy" className="text-xs text-stone-500 hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-xs text-stone-500 hover:text-white">
              Terms of Service
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
