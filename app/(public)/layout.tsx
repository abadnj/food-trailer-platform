import { createClient } from "@/lib/supabase/server"
import { getCompanyInfo } from "@/lib/db/settings"
import { PublicFooter } from "@/components/layout/public-footer"
import { PublicHeader } from "@/components/layout/public-header"

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [company, supabase] = await Promise.all([
    getCompanyInfo(),
    createClient(),
  ])

  const { data: location } = await supabase
    .from("locations")
    .select("city, state")
    .eq("is_active", true)
    .order("created_at")
    .limit(1)
    .maybeSingle()

  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg focus:ring-2 focus:ring-orange-600"
      >
        Skip to main content
      </a>
      <PublicHeader companyName={company.name} companyPhone={company.phone} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter
        companyName={company.name}
        companyPhone={company.phone}
        companyEmail={company.email}
        location={location}
      />
    </div>
  )
}
