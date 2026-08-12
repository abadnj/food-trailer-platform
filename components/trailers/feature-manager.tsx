"use client"

import { useActionState } from "react"

import { formatEnumLabel } from "@/lib/utils/format"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import type { TrailerFormState } from "@/app/admin/trailers/actions"

export function FeatureManager({
  features,
  assignedIds,
  action,
  canEdit,
}: {
  features: { id: string; name: string; category: string }[]
  assignedIds: string[]
  action: (prev: TrailerFormState, formData: FormData) => Promise<TrailerFormState>
  canEdit: boolean
}) {
  const [state, formAction, pending] = useActionState<TrailerFormState, FormData>(
    action,
    {}
  )

  const assigned = new Set(assignedIds)
  const grouped = features.reduce<Record<string, typeof features>>((acc, feature) => {
    ;(acc[feature.category] ??= []).push(feature)
    return acc
  }, {})

  return (
    <form action={formAction} className="grid gap-6">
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

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(grouped).map(([category, items]) => (
          <fieldset key={category} className="rounded-lg border p-4">
            <legend className="px-1 text-sm font-semibold">
              {formatEnumLabel(category)}
            </legend>
            <div className="grid gap-3">
              {items.map((feature) => (
                <div key={feature.id} className="flex items-center gap-3">
                  <Checkbox
                    id={`feature-${feature.id}`}
                    name="feature_ids"
                    value={feature.id}
                    defaultChecked={assigned.has(feature.id)}
                    disabled={!canEdit}
                  />
                  <Label htmlFor={`feature-${feature.id}`} className="font-normal">
                    {feature.name}
                  </Label>
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {canEdit && (
        <Button type="submit" disabled={pending} className="justify-self-start">
          {pending ? "Saving…" : "Save features"}
        </Button>
      )}
    </form>
  )
}
