"use client"

import { useActionState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import type { SettingsActionState } from "@/app/admin/settings/actions"

export interface SettingRow {
  id: string
  key: string
  value: unknown
  description: string | null
  is_public: boolean
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined) return ""
  if (typeof value === "string") return value
  return String(value)
}

function humanizeKey(key: string): string {
  return key
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

export function SettingsForm({
  settings,
  action,
  canEdit,
}: {
  settings: SettingRow[]
  action: (
    prev: SettingsActionState,
    formData: FormData
  ) => Promise<SettingsActionState>
  canEdit: boolean
}) {
  const [state, formAction, pending] = useActionState<
    SettingsActionState,
    FormData
  >(action, {})

  return (
    <form action={formAction} className="grid gap-5">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state.success && (
        <Alert>
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      )}

      {settings.map((setting) => (
        <div key={setting.id} className="grid gap-2">
          <Label htmlFor={setting.key}>
            {humanizeKey(setting.key)}
            {setting.is_public && (
              <span className="text-xs font-normal text-muted-foreground">
                (public)
              </span>
            )}
          </Label>
          <Input
            id={setting.key}
            name={setting.key}
            defaultValue={displayValue(setting.value)}
            disabled={!canEdit}
            type={typeof setting.value === "number" ? "number" : "text"}
            step={typeof setting.value === "number" ? "any" : undefined}
          />
          {setting.description && (
            <p className="text-xs text-muted-foreground">{setting.description}</p>
          )}
        </div>
      ))}

      {canEdit && (
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Saving…" : "Save settings"}
        </Button>
      )}
    </form>
  )
}
