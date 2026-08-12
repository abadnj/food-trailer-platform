import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { getCompanyInfo } from "@/lib/db/settings"

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const company = await getCompanyInfo()

  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader companyName={company.name} companyPhone={company.phone} />
      <main className="flex-1">{children}</main>
      <SiteFooter
        companyName={company.name}
        companyPhone={company.phone}
        companyEmail={company.email}
      />
    </div>
  )
}
