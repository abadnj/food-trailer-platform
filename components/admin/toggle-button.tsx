"use client"

import { useTransition } from "react"

import { Switch } from "@/components/ui/switch"

/**
 * Inline active/inactive switch backed by a server action.
 */
export function ToggleActive({
  id,
  isActive,
  action,
  label,
}: {
  id: string
  isActive: boolean
  action: (id: string, isActive: boolean) => Promise<void>
  label: string
}) {
  const [pending, startTransition] = useTransition()

  return (
    <Switch
      checked={isActive}
      disabled={pending}
      aria-label={label}
      onCheckedChange={(checked) => {
        startTransition(async () => {
          await action(id, checked)
        })
      }}
    />
  )
}
