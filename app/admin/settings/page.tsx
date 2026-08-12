import type { Metadata } from "next"

import { getCurrentUser, requirePermission } from "@/lib/auth/permissions"
import { createClient } from "@/lib/supabase/server"
import { formatDateTime, formatEnumLabel } from "@/lib/utils/format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AdminPageHeader } from "@/components/admin/admin-page-header"
import { SettingsForm, type SettingRow } from "@/components/admin/settings-form"
import { StatusBadge } from "@/components/admin/status-badge"
import { EmptyState } from "@/components/shared/empty-state"

import { updateSettings } from "./actions"

export const metadata: Metadata = { title: "Settings" }

const CATEGORIES = [
  { key: "company", label: "Company" },
  { key: "rental_defaults", label: "Rental Defaults" },
  { key: "pricing_defaults", label: "Pricing Defaults" },
  { key: "quote_defaults", label: "Quote Defaults" },
  { key: "seo", label: "SEO" },
] as const

export default async function SettingsPage() {
  await requirePermission("settings.view")
  const { permissions } = await getCurrentUser()
  const canEdit = permissions.has("settings.edit")

  const supabase = await createClient()
  const [{ data: settings }, { data: integrations }, { data: locations }] =
    await Promise.all([
      supabase
        .from("system_settings")
        .select("id, key, value, description, category, is_public")
        .order("key"),
      supabase
        .from("integration_connections")
        .select("id, provider, status, last_health_check_at")
        .order("provider"),
      supabase.from("locations").select("*").order("name"),
    ])

  const byCategory = (category: string): SettingRow[] =>
    (settings ?? []).filter((s) => s.category === category)

  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Company details, operational defaults and integration status."
      />

      <Tabs defaultValue="company">
        <TabsList className="mb-4 flex w-full flex-wrap justify-start">
          {CATEGORIES.map((category) => (
            <TabsTrigger key={category.key} value={category.key}>
              {category.label}
            </TabsTrigger>
          ))}
          <TabsTrigger value="locations">Locations</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        {CATEGORIES.map((category) => {
          const rows = byCategory(category.key)
          return (
            <TabsContent key={category.key} value={category.key}>
              <Card className="max-w-2xl">
                <CardHeader>
                  <CardTitle className="text-base">{category.label}</CardTitle>
                </CardHeader>
                <CardContent>
                  {rows.length > 0 ? (
                    <SettingsForm
                      settings={rows}
                      action={updateSettings.bind(null, category.key)}
                      canEdit={canEdit}
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No settings in this category yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )
        })}

        <TabsContent value="locations">
          {locations && locations.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {locations.map((location) => (
                <Card key={location.id}>
                  <CardHeader>
                    <CardTitle className="text-base">
                      {location.name}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        ({location.code})
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    <address className="not-italic leading-relaxed">
                      {location.address_line_1}
                      <br />
                      {[location.city, location.state, location.postal_code]
                        .filter(Boolean)
                        .join(", ")}
                    </address>
                    <p className="mt-2">{location.phone}</p>
                    <p>{location.email}</p>
                    <p className="mt-2 text-xs">Timezone: {location.timezone}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState title="No locations configured." />
          )}
        </TabsContent>

        <TabsContent value="integrations">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Integration connections</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left">
                    <tr className="border-b">
                      <th className="pb-2 font-medium">Provider</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 font-medium">Last health check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {(integrations ?? []).map((integration) => (
                      <tr key={integration.id}>
                        <td className="py-2 font-medium">
                          {formatEnumLabel(integration.provider)}
                        </td>
                        <td className="py-2">
                          <StatusBadge status={integration.status} />
                        </td>
                        <td className="py-2 text-muted-foreground">
                          {integration.last_health_check_at
                            ? formatDateTime(integration.last_health_check_at)
                            : "Never"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Live integrations are not enabled in Phase 1. API credentials
                are configured through server environment variables, never
                stored in this table.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
